import { and, count, desc, eq, gte, inArray, lt, lte, ne, sql } from 'drizzle-orm';
import dayjs from 'dayjs';
import orm from '../entity/orm';
import mcpToken from '../entity/mcp-token';
import { mcpAuditConfig, mcpAuditLog } from '../entity/mcp-audit';
import account from '../entity/account';
import email from '../entity/email';
import { star } from '../entity/star';
import user from '../entity/user';
import userService from './user-service';
import accountService from './account-service';
import emailService from './email-service';
import attService from './att-service';
import starService from './star-service';
import roleService from './role-service';
import regKeyService from './reg-key-service';
import settingService from './setting-service';
import analysisService from './analysis-service';
import permService from './perm-service';
import emailUtils from '../utils/email-utils';
import { sqlBriefContent, sqlBriefText } from '../lib/email-list-columns';
import { toUtc } from '../utils/date-uitil';
import { emailConst, isDel, userConst } from '../const/entity-const';
import BizError from '../error/biz-error';

const MCP_PROTOCOL_VERSION = '2025-03-26';
const AUDIT_RETENTION_DAYS = 7;

const SERVER_INFO = {
	name: 'dovailo-mcp',
	version: '1.2.0'
};

let tablesReady = false;

function bytesToHex(bytes) {
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(text) {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return bytesToHex(new Uint8Array(digest));
}

function generateRawToken() {
	const bytes = crypto.getRandomValues(new Uint8Array(24));
	return 'dvl_' + bytesToHex(bytes);
}

function normalizeScope(scope) {
	return scope === 'read_only' ? 'read_only' : 'read_write';
}

function summarizeToolArgs(toolName, args) {
	if (!args || typeof args !== 'object') return '';
	const compact = {};
	for (const [k, v] of Object.entries(args)) {
		if (/secret|token|password|apikey/i.test(k)) {
			compact[k] = '***';
		} else if (k === 'html' || k === 'text') {
			const str = String(v || '');
			compact[k] = str.length > 60 ? `${str.slice(0, 60)}...(${str.length})` : str;
		} else if (Array.isArray(v)) {
			compact[k] = v.length > 5 ? [...v.slice(0, 5), `...+${v.length - 5}`] : v;
		} else {
			compact[k] = v;
		}
	}
	try {
		const json = JSON.stringify(compact);
		return json.length > 280 ? json.slice(0, 277) + '...' : json;
	} catch {
		return String(toolName || '');
	}
}

function escapeLikePattern(str) {
	return `%${String(str || '').trim()}%`;
}

function formatEmailSummaryRow(r, extra = {}) {
	const snippet = emailUtils.formatListText(r.text, 220) || emailUtils.htmlToListText(r.content, 220);
	return {
		emailId: r.emailId,
		from: r.sendEmail ?? r.from ?? '',
		fromName: r.name ?? r.fromName ?? '',
		to: r.toEmail ?? r.to ?? '',
		subject: r.subject || '',
		verificationCode: r.code || null,
		type: r.type,
		status: r.status,
		unread: r.unread === emailConst.unread.UNREAD,
		createTime: r.createTime,
		snippet,
		...extra
	};
}

function parseDateBoundary(dateStr, endOfDay = false) {
	if (!dateStr) return null;
	const parsed = dayjs(String(dateStr).trim());
	if (!parsed.isValid()) return null;
	return (endOfDay ? parsed.endOf('day') : parsed.startOf('day')).format('YYYY-MM-DD HH:mm:ss');
}

function safeJsonParse(raw, fallback) {
	if (!raw) return fallback;
	try {
		return JSON.parse(raw);
	} catch {
		return fallback;
	}
}

// Tool metadata for centralized permission enforcement (token scope + user RBAC perm)
const TOOL_META = {
	// 1. Email query, search & read (personal + admin global)
	list_mailboxes: { access: 'read_only', category: 'email_read' },
	list_emails: { access: 'read_only', category: 'email_read' },
	get_email: { access: 'read_only', category: 'email_read' },
	get_latest_verification_code: { access: 'read_only', category: 'email_read' },
	admin_search_emails: { access: 'read_only', perm: 'all-email:query', category: 'email_read_admin' },
	admin_get_email: { access: 'read_only', perm: 'all-email:query', category: 'email_read_admin' },

	// 2. Email send, reply, star & delete
	send_email: { access: 'read_write', perm: 'email:send', category: 'email_write' },
	reply_email: { access: 'read_write', perm: 'email:send', category: 'email_write' },
	mark_email_read: { access: 'read_write', category: 'email_write' },
	star_email: { access: 'read_write', category: 'email_write' },
	delete_email: { access: 'read_write', perm: 'email:delete', category: 'email_write' },
	restore_email: { access: 'read_write', perm: 'email:delete', category: 'email_write' },
	permanent_delete_email: { access: 'read_write', perm: 'email:delete', category: 'email_write' },
	admin_delete_email: { access: 'read_write', perm: 'all-email:delete', category: 'email_write_admin' },

	// 3. Account, user, role, invite key & system settings queries/management
	create_mailbox: { access: 'read_write', perm: 'account:add', category: 'account_manage' },
	delete_mailbox: { access: 'read_write', perm: 'account:delete', category: 'account_manage' },
	get_my_profile: { access: 'read_only', category: 'account_query' },
	admin_list_users: { access: 'read_only', perm: 'user:query', category: 'admin_query' },
	admin_get_user_mailboxes: { access: 'read_only', perm: 'user:query', category: 'admin_query' },
	admin_list_roles: { access: 'read_only', perm: 'role:query', category: 'admin_query' },
	admin_list_reg_keys: { access: 'read_only', perm: 'reg-key:query', category: 'admin_query' },
	admin_get_settings: { access: 'read_only', perm: 'setting:query', category: 'admin_query' },

	// 4. Email statistics & analytics
	get_mailbox_stats: { access: 'read_only', category: 'analytics' },
	admin_get_analytics: { access: 'read_only', perm: 'analysis:query', category: 'analytics_admin' }
};

const TOOL_DEFINITIONS = [
	// ==================== 1. Email Query / Search / Read ====================
	{
		name: 'list_mailboxes',
		description: 'List all email addresses (mailboxes) belonging to the authenticated user along with unread email counts.',
		inputSchema: {
			type: 'object',
			properties: {},
			additionalProperties: false
		}
	},
	{
		name: 'list_emails',
		description: 'List or search emails in the user\'s inbox, sent, starred, or trash folder with keyword, mailbox, unread, and date filters.',
		inputSchema: {
			type: 'object',
			properties: {
				mailbox: {
					type: 'string',
					description: 'Optional mailbox email address to filter by'
				},
				folder: {
					type: 'string',
					enum: ['inbox', 'sent', 'starred', 'trash'],
					description: 'Folder to list (default: inbox)'
				},
				query: {
					type: 'string',
					description: 'Optional keyword to match in subject, sender, recipient, or body'
				},
				unreadOnly: {
					type: 'boolean',
					description: 'If true, only return unread emails'
				},
				startDate: {
					type: 'string',
					description: 'Optional start date filter (YYYY-MM-DD)'
				},
				endDate: {
					type: 'string',
					description: 'Optional end date filter (YYYY-MM-DD)'
				},
				beforeEmailId: {
					type: 'integer',
					description: 'Optional pagination cursor: return emails with emailId smaller than this value'
				},
				limit: {
					type: 'integer',
					minimum: 1,
					maximum: 50,
					description: 'Max number of emails to return (default: 20, max: 50)'
				}
			},
			additionalProperties: false
		}
	},
	{
		name: 'get_email',
		description: 'Fetch the full content, metadata, attachments list, star status, and extracted verification code of a specific email owned by the user.',
		inputSchema: {
			type: 'object',
			properties: {
				emailId: {
					type: 'integer',
					description: 'The numeric ID of the email to read'
				},
				includeHtml: {
					type: 'boolean',
					description: 'Whether to include raw HTML body (default: true)'
				}
			},
			required: ['emailId'],
			additionalProperties: false
		}
	},
	{
		name: 'get_latest_verification_code',
		description: 'Find the most recent received email containing an AI-extracted verification code (optionally filtered by mailbox address or sender/subject keyword).',
		inputSchema: {
			type: 'object',
			properties: {
				mailbox: {
					type: 'string',
					description: 'Optional recipient mailbox address to filter by'
				},
				query: {
					type: 'string',
					description: 'Optional sender or subject keyword (e.g. GitHub, Google)'
				}
			},
			additionalProperties: false
		}
	},
	{
		name: 'admin_search_emails',
		description: '[Admin] Globally search or list emails across all users and unmatched recipients (requires all-email:query permission).',
		inputSchema: {
			type: 'object',
			properties: {
				query: {
					type: 'string',
					description: 'Optional keyword to match in subject, sender, recipient, or body'
				},
				sender: {
					type: 'string',
					description: 'Optional sender email or name substring'
				},
				recipient: {
					type: 'string',
					description: 'Optional recipient email substring'
				},
				subject: {
					type: 'string',
					description: 'Optional subject substring'
				},
				type: {
					type: 'string',
					enum: ['all', 'receive', 'send', 'noone'],
					description: 'Filter by email type: all, receive, send, or noone (unmatched recipient). Default: all'
				},
				userId: {
					type: 'integer',
					description: 'Optional owner userId filter'
				},
				startDate: {
					type: 'string',
					description: 'Optional start date filter (YYYY-MM-DD)'
				},
				endDate: {
					type: 'string',
					description: 'Optional end date filter (YYYY-MM-DD)'
				},
				includeDeleted: {
					type: 'boolean',
					description: 'Whether to include soft-deleted (trash) emails (default: false)'
				},
				beforeEmailId: {
					type: 'integer',
					description: 'Optional pagination cursor: return emails with emailId smaller than this value'
				},
				limit: {
					type: 'integer',
					minimum: 1,
					maximum: 50,
					description: 'Max number of emails to return (default: 20, max: 50)'
				}
			},
			additionalProperties: false
		}
	},
	{
		name: 'admin_get_email',
		description: '[Admin] Read full details and attachments of any email across the system by emailId (requires all-email:query permission).',
		inputSchema: {
			type: 'object',
			properties: {
				emailId: {
					type: 'integer',
					description: 'The numeric ID of the email to read'
				},
				includeHtml: {
					type: 'boolean',
					description: 'Whether to include raw HTML body (default: true)'
				}
			},
			required: ['emailId'],
			additionalProperties: false
		}
	},

	// ==================== 2. Email Send / Reply / Star / Delete ====================
	{
		name: 'send_email',
		description: 'Send an email from one of the user\'s mailboxes (requires email:send permission and read_write token).',
		inputSchema: {
			type: 'object',
			properties: {
				from: {
					type: 'string',
					description: 'Sender mailbox address owned by the user (defaults to primary mailbox if omitted)'
				},
				to: {
					type: 'array',
					items: { type: 'string' },
					minItems: 1,
					description: 'List of recipient email addresses'
				},
				cc: {
					type: 'array',
					items: { type: 'string' },
					description: 'Optional CC email addresses'
				},
				bcc: {
					type: 'array',
					items: { type: 'string' },
					description: 'Optional BCC email addresses'
				},
				subject: {
					type: 'string',
					description: 'Email subject line'
				},
				text: {
					type: 'string',
					description: 'Plain text email body'
				},
				html: {
					type: 'string',
					description: 'Optional HTML email body'
				}
			},
			required: ['to', 'subject'],
			additionalProperties: false
		}
	},
	{
		name: 'reply_email',
		description: 'Reply to an existing received email while preserving In-Reply-To and References headers (requires email:send permission and read_write token).',
		inputSchema: {
			type: 'object',
			properties: {
				emailId: {
					type: 'integer',
					description: 'The numeric ID of the email to reply to'
				},
				text: {
					type: 'string',
					description: 'Plain text reply body'
				},
				html: {
					type: 'string',
					description: 'Optional HTML reply body'
				}
			},
			required: ['emailId'],
			additionalProperties: false
		}
	},
	{
		name: 'mark_email_read',
		description: 'Mark one or more emails belonging to the user as read.',
		inputSchema: {
			type: 'object',
			properties: {
				emailIds: {
					type: 'array',
					items: { type: 'integer' },
					minItems: 1,
					description: 'Array of email IDs to mark as read'
				}
			},
			required: ['emailIds'],
			additionalProperties: false
		}
	},
	{
		name: 'star_email',
		description: 'Star or unstar an email belonging to the user.',
		inputSchema: {
			type: 'object',
			properties: {
				emailId: {
					type: 'integer',
					description: 'The numeric ID of the email'
				},
				starred: {
					type: 'boolean',
					description: 'true to star the email, false to remove star (default: true)'
				}
			},
			required: ['emailId'],
			additionalProperties: false
		}
	},
	{
		name: 'delete_email',
		description: 'Soft-delete one or more emails belonging to the user (moves them to trash, auto-purged after 7 days).',
		inputSchema: {
			type: 'object',
			properties: {
				emailIds: {
					type: 'array',
					items: { type: 'integer' },
					minItems: 1,
					description: 'Array of email IDs to move to trash'
				}
			},
			required: ['emailIds'],
			additionalProperties: false
		}
	},
	{
		name: 'restore_email',
		description: 'Restore one or more soft-deleted emails from the user\'s trash.',
		inputSchema: {
			type: 'object',
			properties: {
				emailIds: {
					type: 'array',
					items: { type: 'integer' },
					minItems: 1,
					description: 'Array of email IDs in trash to restore'
				}
			},
			required: ['emailIds'],
			additionalProperties: false
		}
	},
	{
		name: 'permanent_delete_email',
		description: 'Permanently delete one or more emails already in the user\'s trash (irreversible).',
		inputSchema: {
			type: 'object',
			properties: {
				emailIds: {
					type: 'array',
					items: { type: 'integer' },
					minItems: 1,
					description: 'Array of email IDs in trash to permanently delete'
				}
			},
			required: ['emailIds'],
			additionalProperties: false
		}
	},
	{
		name: 'admin_delete_email',
		description: '[Admin] Permanently delete one or more emails anywhere in the system (requires all-email:delete permission and read_write token).',
		inputSchema: {
			type: 'object',
			properties: {
				emailIds: {
					type: 'array',
					items: { type: 'integer' },
					minItems: 1,
					description: 'Array of email IDs to permanently delete'
				}
			},
			required: ['emailIds'],
			additionalProperties: false
		}
	},

	// ==================== 3. Account / User / Role / Settings Queries ====================
	{
		name: 'create_mailbox',
		description: 'Create a new email address (mailbox) under one of the allowed domains for the authenticated user.',
		inputSchema: {
			type: 'object',
			properties: {
				email: {
					type: 'string',
					description: 'Full email address to create, e.g. alice@example.com'
				}
			},
			required: ['email'],
			additionalProperties: false
		}
	},
	{
		name: 'delete_mailbox',
		description: 'Delete a secondary mailbox belonging to the authenticated user (primary login mailbox cannot be deleted).',
		inputSchema: {
			type: 'object',
			properties: {
				accountId: {
					type: 'integer',
					description: 'Numeric accountId of the mailbox to delete'
				},
				email: {
					type: 'string',
					description: 'Optional mailbox address (used if accountId is omitted)'
				}
			},
			additionalProperties: false
		}
	},
	{
		name: 'get_my_profile',
		description: 'Get the authenticated user\'s profile, primary mailbox, role quotas, send usage, and effective permissions.',
		inputSchema: {
			type: 'object',
			properties: {},
			additionalProperties: false
		}
	},
	{
		name: 'admin_list_users',
		description: '[Admin] Query system users with email prefix filter, status filter, role info, and pagination (requires user:query permission).',
		inputSchema: {
			type: 'object',
			properties: {
				email: {
					type: 'string',
					description: 'Optional email prefix search'
				},
				status: {
					type: 'string',
					enum: ['all', 'normal', 'banned', 'deleted'],
					description: 'User status filter (default: all)'
				},
				page: {
					type: 'integer',
					minimum: 1,
					description: 'Page number starting at 1 (default: 1)'
				},
				size: {
					type: 'integer',
					minimum: 1,
					maximum: 50,
					description: 'Page size (default: 20, max: 50)'
				}
			},
			additionalProperties: false
		}
	},
	{
		name: 'admin_get_user_mailboxes',
		description: '[Admin] List all mailboxes owned by a specific userId (requires user:query permission).',
		inputSchema: {
			type: 'object',
			properties: {
				userId: {
					type: 'integer',
					description: 'Target userId'
				},
				includeDeleted: {
					type: 'boolean',
					description: 'Whether to include deleted mailboxes (default: false)'
				}
			},
			required: ['userId'],
			additionalProperties: false
		}
	},
	{
		name: 'admin_list_roles',
		description: '[Admin] List all RBAC roles, quotas, domain restrictions, and assigned permission IDs (requires role:query permission).',
		inputSchema: {
			type: 'object',
			properties: {},
			additionalProperties: false
		}
	},
	{
		name: 'admin_list_reg_keys',
		description: '[Admin] List registration invite codes with remaining count, bound role, and expiry status (requires reg-key:query permission).',
		inputSchema: {
			type: 'object',
			properties: {
				code: {
					type: 'string',
					description: 'Optional invite code prefix filter'
				}
			},
			additionalProperties: false
		}
	},
	{
		name: 'admin_get_settings',
		description: '[Admin] Query sanitized system configuration (domains, feature switches, AI provider mode, forwarding/webhook status, storage type; all secrets are omitted). Requires setting:query permission.',
		inputSchema: {
			type: 'object',
			properties: {},
			additionalProperties: false
		}
	},

	// ==================== 4. Email Statistics & Analytics ====================
	{
		name: 'get_mailbox_stats',
		description: 'Get personal email statistics for the authenticated user (inbox, unread, sent, starred, trash totals and per-mailbox breakdown).',
		inputSchema: {
			type: 'object',
			properties: {},
			additionalProperties: false
		}
	},
	{
		name: 'admin_get_analytics',
		description: '[Admin] Get system-wide email and user analytics dashboard data including totals, today\'s send volume, 15-day trends, and top senders (requires analysis:query permission).',
		inputSchema: {
			type: 'object',
			properties: {
				timeZone: {
					type: 'string',
					description: 'IANA timezone for daily trend buckets, e.g. Asia/Shanghai or UTC (default: UTC)'
				}
			},
			additionalProperties: false
		}
	}
];

function jsonRpcResult(id, result) {
	return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(id, code, message, data) {
	const err = { code, message };
	if (data !== undefined) err.data = data;
	return { jsonrpc: '2.0', id: id ?? null, error: err };
}

function toolOk(data) {
	return {
		content: [
			{
				type: 'text',
				text: typeof data === 'string' ? data : JSON.stringify(data, null, 2)
			}
		]
	};
}

function toolErr(message) {
	return {
		isError: true,
		content: [{ type: 'text', text: String(message || 'Tool execution failed') }]
	};
}

function isSuperAdmin(c, userRow) {
	return Boolean(userRow?.email && c.env?.admin && userRow.email === c.env.admin);
}

async function getUserPermSet(c, userRow) {
	if (isSuperAdmin(c, userRow)) {
		return { isAdmin: true, keys: new Set(['*']) };
	}
	const keys = await permService.userPermKeys(c, userRow.userId);
	return { isAdmin: false, keys: new Set(keys || []) };
}

function checkPermSet(permInfo, permKey) {
	if (!permKey) return true;
	return permInfo.isAdmin || permInfo.keys.has(permKey);
}

const mcpService = {
	async createTables(c) {
		if (tablesReady) return;
		await c.env.db.prepare(`
			CREATE TABLE IF NOT EXISTS mcp_token (
				token_id INTEGER PRIMARY KEY AUTOINCREMENT,
				user_id INTEGER NOT NULL,
				name TEXT NOT NULL DEFAULT '',
				token_hash TEXT NOT NULL UNIQUE,
				token_prefix TEXT NOT NULL DEFAULT '',
				scope TEXT NOT NULL DEFAULT 'read_write',
				create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
				last_used_time DATETIME
			)
		`).run();
		try {
			await c.env.db.prepare(`ALTER TABLE mcp_token ADD COLUMN scope TEXT NOT NULL DEFAULT 'read_write';`).run();
		} catch (e) {
			if (!String(e?.message || '').includes('duplicate column')) {
				console.warn('mcp_token scope column:', e?.message);
			}
		}
		await c.env.db.prepare(`
			CREATE INDEX IF NOT EXISTS idx_mcp_token_user_id ON mcp_token(user_id)
		`).run();
		await c.env.db.prepare(`
			CREATE TABLE IF NOT EXISTS mcp_audit_config (
				user_id INTEGER PRIMARY KEY,
				enabled INTEGER NOT NULL DEFAULT 0,
				update_time DATETIME DEFAULT CURRENT_TIMESTAMP
			)
		`).run();
		await c.env.db.prepare(`
			CREATE TABLE IF NOT EXISTS mcp_audit_log (
				log_id INTEGER PRIMARY KEY AUTOINCREMENT,
				user_id INTEGER NOT NULL,
				token_id INTEGER NOT NULL DEFAULT 0,
				token_name TEXT NOT NULL DEFAULT '',
				tool_name TEXT NOT NULL DEFAULT '',
				args_summary TEXT NOT NULL DEFAULT '',
				status INTEGER NOT NULL DEFAULT 0,
				error_msg TEXT NOT NULL DEFAULT '',
				duration_ms INTEGER NOT NULL DEFAULT 0,
				create_time DATETIME DEFAULT CURRENT_TIMESTAMP
			)
		`).run();
		await c.env.db.prepare(`
			CREATE INDEX IF NOT EXISTS idx_mcp_audit_user_time ON mcp_audit_log(user_id, create_time)
		`).run();
		await c.env.db.prepare(`
			CREATE INDEX IF NOT EXISTS idx_mcp_audit_create_time ON mcp_audit_log(create_time)
		`).run();
		tablesReady = true;
	},

	async listTokens(c, userId) {
		await this.createTables(c);
		return orm(c)
			.select({
				tokenId: mcpToken.tokenId,
				name: mcpToken.name,
				tokenPrefix: mcpToken.tokenPrefix,
				scope: mcpToken.scope,
				createTime: mcpToken.createTime,
				lastUsedTime: mcpToken.lastUsedTime
			})
			.from(mcpToken)
			.where(eq(mcpToken.userId, userId))
			.orderBy(desc(mcpToken.tokenId))
			.all();
	},

	async createToken(c, params, userId) {
		await this.createTables(c);
		const name = String(params?.name || 'AI MCP').trim().slice(0, 60) || 'AI MCP';
		const scope = normalizeScope(params?.scope);
		const rawToken = generateRawToken();
		const tokenHash = await sha256Hex(rawToken);
		const tokenPrefix = rawToken.slice(0, 10) + '...';

		const row = await orm(c)
			.insert(mcpToken)
			.values({
				userId,
				name,
				tokenHash,
				tokenPrefix,
				scope
			})
			.returning({
				tokenId: mcpToken.tokenId,
				name: mcpToken.name,
				tokenPrefix: mcpToken.tokenPrefix,
				scope: mcpToken.scope,
				createTime: mcpToken.createTime,
				lastUsedTime: mcpToken.lastUsedTime
			})
			.get();

		return {
			...row,
			token: rawToken
		};
	},

	async deleteToken(c, tokenId, userId) {
		await this.createTables(c);
		await orm(c)
			.delete(mcpToken)
			.where(and(eq(mcpToken.tokenId, Number(tokenId)), eq(mcpToken.userId, userId)))
			.run();
	},

	async getAuditConfig(c, userId) {
		await this.createTables(c);
		const row = await orm(c)
			.select()
			.from(mcpAuditConfig)
			.where(eq(mcpAuditConfig.userId, userId))
			.get();
		return {
			enabled: row ? Number(row.enabled) === 1 : false,
			retentionDays: AUDIT_RETENTION_DAYS
		};
	},

	async setAuditConfig(c, enabled, userId) {
		await this.createTables(c);
		const val = enabled ? 1 : 0;
		const now = toUtc().format('YYYY-MM-DD HH:mm:ss');
		await c.env.db.prepare(`
			INSERT INTO mcp_audit_config (user_id, enabled, update_time)
			VALUES (?, ?, ?)
			ON CONFLICT(user_id) DO UPDATE SET enabled = excluded.enabled, update_time = excluded.update_time
		`).bind(userId, val, now).run();
		return {
			enabled: Boolean(enabled),
			retentionDays: AUDIT_RETENTION_DAYS
		};
	},

	async listAuditLogs(c, params, userId) {
		await this.createTables(c);
		const limit = Math.min(Math.max(Number(params?.limit) || 50, 1), 100);
		const offset = Math.max(Number(params?.offset) || 0, 0);
		const conditions = [eq(mcpAuditLog.userId, userId)];

		if (params?.toolName && String(params.toolName).trim()) {
			conditions.push(eq(mcpAuditLog.toolName, String(params.toolName).trim()));
		}
		if (params?.status === '0' || params?.status === '1' || params?.status === 0 || params?.status === 1) {
			conditions.push(eq(mcpAuditLog.status, Number(params.status)));
		}

		const [config, rows, totalRow] = await Promise.all([
			this.getAuditConfig(c, userId),
			orm(c)
				.select()
				.from(mcpAuditLog)
				.where(and(...conditions))
				.orderBy(desc(mcpAuditLog.logId))
				.limit(limit)
				.offset(offset)
				.all(),
			orm(c)
				.select({ total: count() })
				.from(mcpAuditLog)
				.where(and(...conditions))
				.get()
		]);

		return {
			enabled: config.enabled,
			retentionDays: AUDIT_RETENTION_DAYS,
			total: Number(totalRow?.total || 0),
			list: rows
		};
	},

	async clearAuditLogs(c, userId) {
		await this.createTables(c);
		await orm(c)
			.delete(mcpAuditLog)
			.where(eq(mcpAuditLog.userId, userId))
			.run();
	},

	async recordAuditLog(c, { userId, tokenRow, toolName, args, status, errorMsg, durationMs }) {
		try {
			const config = await this.getAuditConfig(c, userId);
			if (!config.enabled) return;

			await orm(c)
				.insert(mcpAuditLog)
				.values({
					userId,
					tokenId: tokenRow?.tokenId || 0,
					tokenName: String(tokenRow?.name || '').slice(0, 60),
					toolName: String(toolName || '').slice(0, 64),
					argsSummary: summarizeToolArgs(toolName, args),
					status: status ? 1 : 0,
					errorMsg: String(errorMsg || '').slice(0, 200),
					durationMs: Math.max(0, Math.round(Number(durationMs) || 0)),
					createTime: toUtc().format('YYYY-MM-DD HH:mm:ss')
				})
				.run();
		} catch (e) {
			console.error('recordAuditLog error:', e?.message || e);
		}
	},

	async autoCleanAuditLogs(c) {
		try {
			await this.createTables(c);
			const cutoff = toUtc().subtract(AUDIT_RETENTION_DAYS, 'day').format('YYYY-MM-DD HH:mm:ss');
			await orm(c)
				.delete(mcpAuditLog)
				.where(lt(mcpAuditLog.createTime, cutoff))
				.run();
		} catch (e) {
			console.error('autoCleanAuditLogs error:', e?.message || e);
		}
	},

	async authenticate(c) {
		await this.createTables(c);
		const authHeader = c.req.header('authorization') || '';
		let rawToken = '';
		if (authHeader.toLowerCase().startsWith('bearer ')) {
			rawToken = authHeader.slice(7).trim();
		} else if (authHeader.trim()) {
			rawToken = authHeader.trim();
		} else {
			rawToken = (c.req.query('token') || '').trim();
		}

		if (!rawToken) {
			return null;
		}

		const tokenHash = await sha256Hex(rawToken);
		const tokenRow = await orm(c)
			.select()
			.from(mcpToken)
			.where(eq(mcpToken.tokenHash, tokenHash))
			.get();

		if (!tokenRow) {
			return null;
		}

		const userRow = await userService.selectById(c, tokenRow.userId);
		if (!userRow || userRow.status === userConst.status.BAN) {
			return null;
		}

		await orm(c)
			.update(mcpToken)
			.set({ lastUsedTime: dayjs().format('YYYY-MM-DD HH:mm:ss') })
			.where(eq(mcpToken.tokenId, tokenRow.tokenId))
			.run();

		c.set?.('mcpToken', tokenRow);
		c.set?.('user', userRow);
		return userRow;
	},

	async handleJsonRpc(c, payload, userRow) {
		if (!payload || payload.jsonrpc !== '2.0' || !payload.method) {
			return jsonRpcError(payload?.id, -32600, 'Invalid JSON-RPC 2.0 request');
		}

		const { id, method, params } = payload;
		const tokenRow = c.get?.('mcpToken') || null;
		const scope = normalizeScope(tokenRow?.scope);

		if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
			return null;
		}

		if (method === 'ping') {
			return jsonRpcResult(id, {});
		}

		if (method === 'initialize') {
			const clientVersion = params?.protocolVersion;
			return jsonRpcResult(id, {
				protocolVersion: clientVersion || MCP_PROTOCOL_VERSION,
				capabilities: {
					tools: { listChanged: false }
				},
				serverInfo: SERVER_INFO,
				instructions: 'Dovailo MCP server for querying/searching/reading emails (including admin global search), sending/replying/deleting emails, managing accounts/users/roles/settings, and inspecting email analytics.'
			});
		}

		if (method === 'tools/list') {
			const permInfo = await getUserPermSet(c, userRow);
			const tools = TOOL_DEFINITIONS.filter((tool) => {
				const meta = TOOL_META[tool.name];
				if (!meta) return false;
				if (scope === 'read_only' && meta.access !== 'read_only') return false;
				if (meta.perm && !checkPermSet(permInfo, meta.perm)) return false;
				return true;
			});
			return jsonRpcResult(id, { tools });
		}

		if (method === 'tools/call') {
			const toolName = String(params?.name || '');
			const args = params?.arguments || {};
			const start = Date.now();
			const meta = TOOL_META[toolName];

			try {
				if (!meta) {
					const unknownErr = `Unknown tool: ${toolName}`;
					await this.recordAuditLog(c, {
						userId: userRow.userId,
						tokenRow,
						toolName,
						args,
						status: 1,
						errorMsg: unknownErr,
						durationMs: Date.now() - start
					});
					return jsonRpcResult(id, toolErr(unknownErr));
				}

				// Layer 1: MCP Token Scope check
				if (scope === 'read_only' && meta.access !== 'read_only') {
					const deniedMsg = `Permission denied: this MCP token is read-only and cannot call ${toolName}`;
					await this.recordAuditLog(c, {
						userId: userRow.userId,
						tokenRow,
						toolName,
						args,
						status: 1,
						errorMsg: 'Permission denied: read-only token',
						durationMs: Date.now() - start
					});
					return jsonRpcResult(id, toolErr(deniedMsg));
				}

				// Layer 2: User RBAC Permission check
				const permInfo = await getUserPermSet(c, userRow);
				if (meta.perm && !checkPermSet(permInfo, meta.perm)) {
					const deniedMsg = `Permission denied: missing RBAC permission (${meta.perm})`;
					await this.recordAuditLog(c, {
						userId: userRow.userId,
						tokenRow,
						toolName,
						args,
						status: 1,
						errorMsg: deniedMsg,
						durationMs: Date.now() - start
					});
					return jsonRpcResult(id, toolErr(deniedMsg));
				}

				const res = await this.callTool(c, toolName, args, userRow, permInfo);
				const isErr = Boolean(res?.isError);
				const errText = isErr ? (res?.content?.[0]?.text || 'Tool returned error') : '';
				await this.recordAuditLog(c, {
					userId: userRow.userId,
					tokenRow,
					toolName,
					args,
					status: isErr ? 1 : 0,
					errorMsg: errText,
					durationMs: Date.now() - start
				});
				return jsonRpcResult(id, res);
			} catch (e) {
				const errMsg = e?.message || String(e);
				await this.recordAuditLog(c, {
					userId: userRow.userId,
					tokenRow,
					toolName,
					args,
					status: 1,
					errorMsg: errMsg,
					durationMs: Date.now() - start
				});
				return jsonRpcResult(id, toolErr(errMsg));
			}
		}

		return jsonRpcError(id, -32601, `Method not found: ${method}`);
	},

	async callTool(c, toolName, args, userRow, permInfo) {
		const userId = userRow.userId;

		switch (toolName) {
			// ==================== 1. Email Query / Search / Read ====================
			case 'list_mailboxes': {
				const accounts = await orm(c)
					.select({
						accountId: account.accountId,
						email: account.email,
						name: account.name,
						createTime: account.createTime
					})
					.from(account)
					.where(and(eq(account.userId, userId), eq(account.isDel, isDel.NORMAL)))
					.orderBy(desc(account.sort), account.accountId)
					.all();

				const unreadRows = await orm(c)
					.select({
						accountId: email.accountId,
						count: sql`count(${email.emailId})`.as('count')
					})
					.from(email)
					.where(and(
						eq(email.userId, userId),
						eq(email.type, emailConst.type.RECEIVE),
						eq(email.isDel, isDel.NORMAL),
						eq(email.unread, emailConst.unread.UNREAD)
					))
					.groupBy(email.accountId)
					.all();

				const unreadMap = new Map(unreadRows.map((r) => [r.accountId, Number(r.count || 0)]));
				return toolOk({
					mailboxes: accounts.map((a) => ({
						...a,
						isPrimary: a.email.toLowerCase() === userRow.email.toLowerCase(),
						unreadCount: unreadMap.get(a.accountId) || 0
					}))
				});
			}

			case 'list_emails': {
				await emailService.ensureDeleteTimeColumn(c);
				const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
				const folder = ['inbox', 'sent', 'starred', 'trash'].includes(args.folder) ? args.folder : 'inbox';

				const conditions = [eq(email.userId, userId)];

				if (folder === 'trash') {
					conditions.push(eq(email.isDel, isDel.DELETE));
					conditions.push(ne(email.status, emailConst.status.SAVING));
				} else {
					conditions.push(eq(email.isDel, isDel.NORMAL));
					if (folder === 'inbox') {
						conditions.push(eq(email.type, emailConst.type.RECEIVE));
					} else if (folder === 'sent') {
						conditions.push(eq(email.type, emailConst.type.SEND));
					}
				}

				if (args.mailbox) {
					const acc = await orm(c)
						.select({ accountId: account.accountId })
						.from(account)
						.where(and(
							eq(account.userId, userId),
							eq(account.isDel, isDel.NORMAL),
							sql`${account.email} COLLATE NOCASE = ${String(args.mailbox).trim()}`
						))
						.get();
					if (!acc) {
						return toolOk({ folder, emails: [], total: 0 });
					}
					conditions.push(eq(email.accountId, acc.accountId));
				}

				if (args.unreadOnly) {
					conditions.push(eq(email.unread, emailConst.unread.UNREAD));
				}

				const startTs = parseDateBoundary(args.startDate, false);
				if (startTs) conditions.push(gte(email.createTime, startTs));
				const endTs = parseDateBoundary(args.endDate, true);
				if (endTs) conditions.push(lte(email.createTime, endTs));

				const beforeId = Number(args.beforeEmailId);
				if (Number.isInteger(beforeId) && beforeId > 0) {
					conditions.push(lt(email.emailId, beforeId));
				}

				if (args.query && String(args.query).trim()) {
					const pattern = escapeLikePattern(args.query);
					conditions.push(sql`(
						${email.subject} LIKE ${pattern}
						OR ${email.sendEmail} LIKE ${pattern}
						OR ${email.name} LIKE ${pattern}
						OR ${email.toEmail} LIKE ${pattern}
						OR ${email.text} LIKE ${pattern}
						OR ${email.content} LIKE ${pattern}
					)`);
				}

				let rows;
				if (folder === 'starred') {
					rows = await orm(c)
						.select({
							emailId: email.emailId,
							sendEmail: email.sendEmail,
							name: email.name,
							toEmail: email.toEmail,
							subject: email.subject,
							code: email.code,
							type: email.type,
							status: email.status,
							unread: email.unread,
							text: sqlBriefText(email.text).as('text'),
							content: sqlBriefContent(email.text, email.content).as('content'),
							createTime: email.createTime
						})
						.from(star)
						.innerJoin(email, eq(email.emailId, star.emailId))
						.where(and(eq(star.userId, userId), ...conditions))
						.orderBy(desc(email.emailId))
						.limit(limit)
						.all();
				} else {
					rows = await orm(c)
						.select({
							emailId: email.emailId,
							sendEmail: email.sendEmail,
							name: email.name,
							toEmail: email.toEmail,
							subject: email.subject,
							code: email.code,
							type: email.type,
							status: email.status,
							unread: email.unread,
							text: sqlBriefText(email.text).as('text'),
							content: sqlBriefContent(email.text, email.content).as('content'),
							createTime: email.createTime,
							deleteTime: email.deleteTime
						})
						.from(email)
						.where(and(...conditions))
						.orderBy(desc(email.emailId))
						.limit(limit)
						.all();
				}

				return toolOk({
					folder,
					count: rows.length,
					nextBeforeEmailId: rows.length === limit ? rows[rows.length - 1].emailId : null,
					emails: rows.map((r) => formatEmailSummaryRow(r, folder === 'trash' ? { deleteTime: r.deleteTime || '' } : {}))
				});
			}

			case 'get_email': {
				const emailId = Number(args.emailId);
				if (!emailId) return toolErr('emailId is required');
				const row = await orm(c)
					.select()
					.from(email)
					.where(and(eq(email.emailId, emailId), eq(email.userId, userId)))
					.get();
				if (!row || row.status === emailConst.status.SAVING) return toolErr('Email not found');

				const [atts, starRow] = await Promise.all([
					attService.selectByEmailIds(c, [row.emailId]),
					orm(c).select({ starId: star.starId }).from(star)
						.where(and(eq(star.userId, userId), eq(star.emailId, row.emailId)))
						.get()
				]);

				const includeHtml = args.includeHtml !== false;
				return toolOk({
					emailId: row.emailId,
					from: row.sendEmail,
					fromName: row.name,
					to: row.toEmail,
					recipients: safeJsonParse(row.recipient, []),
					cc: safeJsonParse(row.cc, []),
					bcc: safeJsonParse(row.bcc, []),
					subject: row.subject,
					verificationCode: row.code || null,
					type: row.type,
					status: row.status,
					inTrash: row.isDel === isDel.DELETE,
					starred: Boolean(starRow),
					unread: row.unread === emailConst.unread.UNREAD,
					createTime: row.createTime,
					text: row.text || emailUtils.htmlToText(row.content || ''),
					...(includeHtml ? { html: row.content || '' } : {}),
					attachments: (atts || []).map(a => ({
						attId: a.attId,
						filename: a.filename,
						mimeType: a.mimeType,
						size: a.size
					}))
				});
			}

			case 'get_latest_verification_code': {
				const conditions = [
					eq(email.userId, userId),
					eq(email.type, emailConst.type.RECEIVE),
					eq(email.isDel, isDel.NORMAL),
					sql`coalesce(${email.code}, '') != ''`
				];

				if (args.mailbox) {
					conditions.push(sql`${email.toEmail} COLLATE NOCASE = ${String(args.mailbox).trim()}`);
				}
				if (args.query && String(args.query).trim()) {
					const pattern = escapeLikePattern(args.query);
					conditions.push(sql`(${email.subject} LIKE ${pattern} OR ${email.sendEmail} LIKE ${pattern} OR ${email.name} LIKE ${pattern})`);
				}

				const row = await orm(c)
					.select({
						emailId: email.emailId,
						code: email.code,
						subject: email.subject,
						from: email.sendEmail,
						fromName: email.name,
						to: email.toEmail,
						createTime: email.createTime
					})
					.from(email)
					.where(and(...conditions))
					.orderBy(desc(email.emailId))
					.limit(1)
					.get();

				if (!row) {
					return toolOk({ found: false, message: 'No email with a verification code was found.' });
				}
				return toolOk({ found: true, ...row });
			}

			case 'admin_search_emails': {
				const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
				const conditions = [ne(email.status, emailConst.status.SAVING)];

				if (!args.includeDeleted) {
					conditions.push(eq(email.isDel, isDel.NORMAL));
				}

				const filterType = args.type || 'all';
				if (filterType === 'receive') {
					conditions.push(eq(email.type, emailConst.type.RECEIVE));
					conditions.push(ne(email.status, emailConst.status.NOONE));
				} else if (filterType === 'send') {
					conditions.push(eq(email.type, emailConst.type.SEND));
				} else if (filterType === 'noone') {
					conditions.push(eq(email.status, emailConst.status.NOONE));
				}

				if (Number.isInteger(Number(args.userId)) && Number(args.userId) >= 0 && args.userId !== undefined) {
					conditions.push(eq(email.userId, Number(args.userId)));
				}
				if (args.sender && String(args.sender).trim()) {
					const p = escapeLikePattern(args.sender);
					conditions.push(sql`(${email.sendEmail} LIKE ${p} OR ${email.name} LIKE ${p})`);
				}
				if (args.recipient && String(args.recipient).trim()) {
					const p = escapeLikePattern(args.recipient);
					conditions.push(sql`(${email.toEmail} LIKE ${p} OR ${email.recipient} LIKE ${p})`);
				}
				if (args.subject && String(args.subject).trim()) {
					conditions.push(sql`${email.subject} LIKE ${escapeLikePattern(args.subject)}`);
				}
				if (args.query && String(args.query).trim()) {
					const p = escapeLikePattern(args.query);
					conditions.push(sql`(
						${email.subject} LIKE ${p}
						OR ${email.sendEmail} LIKE ${p}
						OR ${email.name} LIKE ${p}
						OR ${email.toEmail} LIKE ${p}
						OR ${email.text} LIKE ${p}
						OR ${email.content} LIKE ${p}
					)`);
				}

				const startTs = parseDateBoundary(args.startDate, false);
				if (startTs) conditions.push(gte(email.createTime, startTs));
				const endTs = parseDateBoundary(args.endDate, true);
				if (endTs) conditions.push(lte(email.createTime, endTs));

				const beforeId = Number(args.beforeEmailId);
				if (Number.isInteger(beforeId) && beforeId > 0) {
					conditions.push(lt(email.emailId, beforeId));
				}

				const [rows, totalRow] = await Promise.all([
					orm(c)
						.select({
							emailId: email.emailId,
							userId: email.userId,
							accountId: email.accountId,
							sendEmail: email.sendEmail,
							name: email.name,
							toEmail: email.toEmail,
							subject: email.subject,
							code: email.code,
							type: email.type,
							status: email.status,
							unread: email.unread,
							isDel: email.isDel,
							text: sqlBriefText(email.text).as('text'),
							content: sqlBriefContent(email.text, email.content).as('content'),
							createTime: email.createTime
						})
						.from(email)
						.where(and(...conditions))
						.orderBy(desc(email.emailId))
						.limit(limit)
						.all(),
					orm(c)
						.select({ total: count() })
						.from(email)
						.where(and(...conditions))
						.get()
				]);

				return toolOk({
					total: Number(totalRow?.total || 0),
					count: rows.length,
					nextBeforeEmailId: rows.length === limit ? rows[rows.length - 1].emailId : null,
					emails: rows.map((r) => formatEmailSummaryRow(r, {
						userId: r.userId,
						accountId: r.accountId,
						inTrash: r.isDel === isDel.DELETE
					}))
				});
			}

			case 'admin_get_email': {
				const emailId = Number(args.emailId);
				if (!emailId) return toolErr('emailId is required');
				const row = await orm(c)
					.select()
					.from(email)
					.where(eq(email.emailId, emailId))
					.get();
				if (!row) return toolErr('Email not found');

				const atts = await attService.selectByEmailIds(c, [row.emailId]);
				const includeHtml = args.includeHtml !== false;
				return toolOk({
					emailId: row.emailId,
					userId: row.userId,
					accountId: row.accountId,
					from: row.sendEmail,
					fromName: row.name,
					senderEmail: row.senderEmail || '',
					to: row.toEmail,
					recipients: safeJsonParse(row.recipient, []),
					cc: safeJsonParse(row.cc, []),
					bcc: safeJsonParse(row.bcc, []),
					subject: row.subject,
					verificationCode: row.code || null,
					type: row.type,
					status: row.status,
					inTrash: row.isDel === isDel.DELETE,
					unread: row.unread === emailConst.unread.UNREAD,
					createTime: row.createTime,
					text: row.text || emailUtils.htmlToText(row.content || ''),
					...(includeHtml ? { html: row.content || '' } : {}),
					attachments: (atts || []).map(a => ({
						attId: a.attId,
						filename: a.filename,
						mimeType: a.mimeType,
						size: a.size
					}))
				});
			}

			// ==================== 2. Email Send / Reply / Star / Delete ====================
			case 'send_email': {
				const toList = Array.isArray(args.to) ? args.to.filter(Boolean) : [];
				if (!toList.length) return toolErr('to must be a non-empty list of email addresses');
				if (!args.subject) return toolErr('subject is required');

				let senderAcc;
				if (args.from) {
					senderAcc = await orm(c)
						.select()
						.from(account)
						.where(and(
							eq(account.userId, userId),
							eq(account.isDel, isDel.NORMAL),
							sql`${account.email} COLLATE NOCASE = ${String(args.from).trim()}`
						))
						.get();
				} else {
					senderAcc = await orm(c)
						.select()
						.from(account)
						.where(and(eq(account.userId, userId), eq(account.isDel, isDel.NORMAL)))
						.orderBy(desc(account.sort), account.accountId)
						.limit(1)
						.get();
				}
				if (!senderAcc) {
					return toolErr('Sender mailbox not found');
				}

				const textBody = args.text || '';
				const htmlBody = args.html || (textBody ? `<p>${textBody.replace(/\n/g, '<br/>')}</p>` : '');
				await emailService.send(c, {
					accountId: senderAcc.accountId,
					name: senderAcc.name,
					receiveEmail: toList,
					ccEmail: Array.isArray(args.cc) ? args.cc.filter(Boolean) : [],
					bccEmail: Array.isArray(args.bcc) ? args.bcc.filter(Boolean) : [],
					subject: args.subject,
					text: textBody,
					content: htmlBody,
					attachments: []
				}, userId);

				return toolOk({ sent: true, from: senderAcc.email, to: toList, subject: args.subject });
			}

			case 'reply_email': {
				const targetId = Number(args.emailId);
				if (!targetId) return toolErr('emailId is required');
				const originRow = await orm(c)
					.select()
					.from(email)
					.where(and(eq(email.emailId, targetId), eq(email.userId, userId), eq(email.isDel, isDel.NORMAL)))
					.get();
				if (!originRow) return toolErr('Original email not found');
				if (!originRow.sendEmail) return toolErr('Original email has no sender address to reply to');

				const senderAcc = await orm(c)
					.select()
					.from(account)
					.where(and(eq(account.accountId, originRow.accountId), eq(account.userId, userId), eq(account.isDel, isDel.NORMAL)))
					.get();
				if (!senderAcc) return toolErr('Sender mailbox not found');

				const replySubject = /^re:/i.test(String(originRow.subject || '').trim())
					? originRow.subject
					: `Re: ${originRow.subject || ''}`.trim();
				const textBody = args.text || '';
				const htmlBody = args.html || (textBody ? `<p>${textBody.replace(/\n/g, '<br/>')}</p>` : '');

				await emailService.send(c, {
					accountId: senderAcc.accountId,
					name: senderAcc.name,
					sendType: 'reply',
					emailId: originRow.emailId,
					receiveEmail: [originRow.sendEmail],
					subject: replySubject,
					text: textBody,
					content: htmlBody,
					attachments: []
				}, userId);

				return toolOk({ replied: true, emailId: originRow.emailId, from: senderAcc.email, to: [originRow.sendEmail], subject: replySubject });
			}

			case 'mark_email_read': {
				const ids = (args.emailIds || []).map(Number).filter(Boolean);
				if (!ids.length) return toolErr('emailIds must be a non-empty array');
				await orm(c)
					.update(email)
					.set({ unread: emailConst.unread.READ })
					.where(and(eq(email.userId, userId), inArray(email.emailId, ids)))
					.run();
				return toolOk({ markedRead: ids });
			}

			case 'star_email': {
				const emailId = Number(args.emailId);
				if (!emailId) return toolErr('emailId is required');
				const starred = args.starred !== false;
				if (starred) {
					await starService.add(c, { emailId }, userId);
				} else {
					await starService.cancel(c, { emailId }, userId);
				}
				return toolOk({ emailId, starred });
			}

			case 'delete_email': {
				const ids = (args.emailIds || []).map(Number).filter(Boolean);
				if (!ids.length) return toolErr('emailIds must be a non-empty array');
				await emailService.delete(c, { emailIds: ids.join(',') }, userId);
				return toolOk({ movedToTrash: ids });
			}

			case 'restore_email': {
				const ids = (args.emailIds || []).map(Number).filter(Boolean);
				if (!ids.length) return toolErr('emailIds must be a non-empty array');
				await emailService.restore(c, { emailIds: ids }, userId);
				return toolOk({ restored: ids });
			}

			case 'permanent_delete_email': {
				const ids = (args.emailIds || []).map(Number).filter(Boolean);
				if (!ids.length) return toolErr('emailIds must be a non-empty array');
				await emailService.permanentDelete(c, { emailIds: ids.join(',') }, userId);
				return toolOk({ permanentlyDeleted: ids });
			}

			case 'admin_delete_email': {
				const ids = (args.emailIds || []).map(Number).filter(Boolean);
				if (!ids.length) return toolErr('emailIds must be a non-empty array');
				await emailService.physicsDelete(c, { emailIds: ids.join(',') });
				return toolOk({ permanentlyDeleted: ids });
			}

			// ==================== 3. Account / User / Role / Settings ====================
			case 'create_mailbox': {
				const created = await accountService.add(c, { email: args.email }, userId);
				return toolOk({
					accountId: created.accountId,
					email: created.email,
					name: created.name
				});
			}

			case 'delete_mailbox': {
				let targetAccountId = Number(args.accountId);
				if (!targetAccountId && args.email) {
					const found = await orm(c)
						.select({ accountId: account.accountId })
						.from(account)
						.where(and(
							eq(account.userId, userId),
							eq(account.isDel, isDel.NORMAL),
							sql`${account.email} COLLATE NOCASE = ${String(args.email).trim()}`
						))
						.get();
					if (!found) return toolErr('Mailbox not found');
					targetAccountId = found.accountId;
				}
				if (!targetAccountId) return toolErr('accountId or email is required');
				await accountService.delete(c, { accountId: targetAccountId }, userId);
				return toolOk({ deleted: true, accountId: targetAccountId });
			}

			case 'get_my_profile': {
				const info = await userService.loginUserInfo(c, userId);
				return toolOk({
					userId: info.userId,
					email: info.email,
					name: info.name,
					sendCount: info.sendCount,
					isSuperAdmin: permInfo.isAdmin,
					role: info.role ? {
						roleId: info.role.roleId,
						name: info.role.name,
						sendCount: info.role.sendCount,
						sendType: info.role.sendType,
						accountCount: info.role.accountCount,
						availDomain: info.role.availDomain
					} : null,
					permissions: info.permKeys
				});
			}

			case 'admin_list_users': {
				const page = Math.max(Number(args.page) || 1, 1);
				const size = Math.min(Math.max(Number(args.size) || 20, 1), 50);
				const statusArg = args.status || 'all';
				const conditions = [];

				if (statusArg === 'normal') {
					conditions.push(eq(user.status, userConst.status.NORMAL));
					conditions.push(eq(user.isDel, isDel.NORMAL));
				} else if (statusArg === 'banned') {
					conditions.push(eq(user.status, userConst.status.BAN));
					conditions.push(eq(user.isDel, isDel.NORMAL));
				} else if (statusArg === 'deleted') {
					conditions.push(eq(user.isDel, isDel.DELETE));
				}

				if (args.email && String(args.email).trim()) {
					conditions.push(sql`${user.email} COLLATE NOCASE LIKE ${escapeLikePattern(args.email)}`);
				}

				const whereExpr = conditions.length ? and(...conditions) : undefined;
				const [rows, totalRow, roles] = await Promise.all([
					orm(c)
						.select({
							userId: user.userId,
							email: user.email,
							type: user.type,
							status: user.status,
							isDel: user.isDel,
							sendCount: user.sendCount,
							activeTime: user.activeTime,
							createTime: user.createTime
						})
						.from(user)
						.where(whereExpr)
						.orderBy(desc(user.userId))
						.limit(size)
						.offset((page - 1) * size)
						.all(),
					orm(c).select({ total: count() }).from(user).where(whereExpr).get(),
					roleService.roleSelectUse(c)
				]);

				const userIds = rows.map(r => r.userId);
				const accountCounts = userIds.length
					? await accountService.selectUserAccountCountList(c, userIds, isDel.NORMAL)
					: [];
				const accCountMap = new Map(accountCounts.map(a => [a.userId, Number(a.count || 0)]));
				const roleMap = new Map((roles || []).map(r => [r.roleId, r.name]));

				return toolOk({
					page,
					size,
					total: Number(totalRow?.total || 0),
					users: rows.map(u => ({
						userId: u.userId,
						email: u.email,
						isAdmin: u.email === c.env.admin,
						roleId: u.type,
						roleName: u.email === c.env.admin ? 'Admin' : (roleMap.get(u.type) || ''),
						status: u.isDel === isDel.DELETE ? 'deleted' : (u.status === userConst.status.BAN ? 'banned' : 'normal'),
						mailboxCount: accCountMap.get(u.userId) || 0,
						sendCount: u.sendCount,
						activeTime: u.activeTime,
						createTime: u.createTime
					}))
				});
			}

			case 'admin_get_user_mailboxes': {
				const targetUserId = Number(args.userId);
				if (!targetUserId) return toolErr('userId is required');
				const conds = [eq(account.userId, targetUserId)];
				if (!args.includeDeleted) {
					conds.push(eq(account.isDel, isDel.NORMAL));
				}
				const accounts = await orm(c)
					.select({
						accountId: account.accountId,
						userId: account.userId,
						email: account.email,
						name: account.name,
						isDel: account.isDel,
						createTime: account.createTime
					})
					.from(account)
					.where(and(...conds))
					.orderBy(desc(account.sort), account.accountId)
					.all();

				return toolOk({
					userId: targetUserId,
					count: accounts.length,
					mailboxes: accounts.map(a => ({
						...a,
						deleted: a.isDel === isDel.DELETE
					}))
				});
			}

			case 'admin_list_roles': {
				const roles = await roleService.roleList(c);
				return toolOk({ count: roles.length, roles });
			}

			case 'admin_list_reg_keys': {
				const keys = await regKeyService.list(c, { code: args.code || '' });
				return toolOk({
					count: keys.length,
					regKeys: keys.map(k => ({
						regKeyId: k.regKeyId,
						code: k.code,
						roleId: k.roleId,
						roleName: k.roleName,
						remainingCount: k.count,
						expireTime: k.expireTime,
						expired: k.expireTime === null,
						createTime: k.createTime
					}))
				});
			}

			case 'admin_get_settings': {
				const s = await settingService.get(c);
				return toolOk({
					title: s.title,
					domains: s.domainList,
					registerEnabled: s.register === 0,
					receiveEnabled: s.receive === 0,
					sendEnabled: s.send === 0,
					manyEmailEnabled: s.manyEmail === 0,
					addEmailEnabled: s.addEmail === 0,
					regKeyRequired: s.regKey === 0,
					noRecipientReceive: s.noRecipient === 0,
					syncDelete: s.syncDelete === 0,
					autoCleanDays: s.autoCleanDays,
					storageType: s.storageType,
					hasR2: s.hasR2,
					hasCfEmail: s.hasCfEmail,
					hasResendTokens: Object.keys(s.resendTokens || {}).length > 0,
					resendDomains: Object.keys(s.resendTokens || {}),
					telegramForwardEnabled: s.tgBotStatus === 0,
					emailForwardEnabled: s.forwardStatus === 0,
					webhookEnabled: s.webhookStatus === 0,
					ai: {
						codeRecognitionEnabled: s.aiCode === 0,
						hasWorkersAi: s.hasWorkersAi,
						summaryTranslateEnabled: s.aiConfig?.summaryEnabled !== false,
						provider: s.aiConfig?.provider || 'auto',
						workersAiModel: s.aiConfig?.workersAiModel || '',
						apiBaseUrl: s.aiConfig?.apiBaseUrl || '',
						apiModel: s.aiConfig?.apiModel || '',
						hasThirdPartyApiKey: Boolean(s.aiConfig?.hasApiKey)
					},
					oauth: {
						githubEnabled: s.githubSwitch === 0,
						googleEnabled: s.googleSwitch === 0,
						linuxdoEnabled: s.linuxdoSwitch === 0
					}
				});
			}

			// ==================== 4. Email Statistics & Analytics ====================
			case 'get_mailbox_stats': {
				await emailService.ensureDeleteTimeColumn(c);
				const [
					receivedRow,
					unreadRow,
					sentRow,
					trashRow,
					starredRow,
					accounts,
					perBoxCounts
				] = await Promise.all([
					orm(c).select({ total: count() }).from(email).where(and(
						eq(email.userId, userId),
						eq(email.type, emailConst.type.RECEIVE),
						eq(email.isDel, isDel.NORMAL)
					)).get(),
					orm(c).select({ total: count() }).from(email).where(and(
						eq(email.userId, userId),
						eq(email.type, emailConst.type.RECEIVE),
						eq(email.isDel, isDel.NORMAL),
						eq(email.unread, emailConst.unread.UNREAD)
					)).get(),
					orm(c).select({ total: count() }).from(email).where(and(
						eq(email.userId, userId),
						eq(email.type, emailConst.type.SEND),
						eq(email.isDel, isDel.NORMAL)
					)).get(),
					orm(c).select({ total: count() }).from(email).where(and(
						eq(email.userId, userId),
						eq(email.isDel, isDel.DELETE),
						ne(email.status, emailConst.status.SAVING)
					)).get(),
					orm(c).select({ total: count() }).from(star)
						.innerJoin(email, eq(email.emailId, star.emailId))
						.where(and(eq(star.userId, userId), eq(email.isDel, isDel.NORMAL)))
						.get(),
					orm(c).select({ accountId: account.accountId, email: account.email, name: account.name })
						.from(account)
						.where(and(eq(account.userId, userId), eq(account.isDel, isDel.NORMAL)))
						.orderBy(desc(account.sort), account.accountId)
						.all(),
					orm(c).select({
						accountId: email.accountId,
						received: sql`sum(case when ${email.type} = ${emailConst.type.RECEIVE} then 1 else 0 end)`.as('received'),
						unread: sql`sum(case when ${email.type} = ${emailConst.type.RECEIVE} and ${email.unread} = ${emailConst.unread.UNREAD} then 1 else 0 end)`.as('unread'),
						sent: sql`sum(case when ${email.type} = ${emailConst.type.SEND} then 1 else 0 end)`.as('sent')
					})
						.from(email)
						.where(and(eq(email.userId, userId), eq(email.isDel, isDel.NORMAL)))
						.groupBy(email.accountId)
						.all()
				]);

				const boxMap = new Map(perBoxCounts.map(r => [r.accountId, {
					received: Number(r.received || 0),
					unread: Number(r.unread || 0),
					sent: Number(r.sent || 0)
				}]));

				return toolOk({
					summary: {
						mailboxCount: accounts.length,
						inboxTotal: Number(receivedRow?.total || 0),
						unreadTotal: Number(unreadRow?.total || 0),
						sentTotal: Number(sentRow?.total || 0),
						starredTotal: Number(starredRow?.total || 0),
						trashTotal: Number(trashRow?.total || 0)
					},
					mailboxes: accounts.map(a => ({
						accountId: a.accountId,
						email: a.email,
						name: a.name,
						...(boxMap.get(a.accountId) || { received: 0, unread: 0, sent: 0 })
					}))
				});
			}

			case 'admin_get_analytics': {
				const timeZone = String(args.timeZone || 'UTC').trim() || 'UTC';
				const data = await analysisService.echarts(c, { timeZone });
				return toolOk({
					timeZone,
					...data
				});
			}

			default:
				throw new BizError(`Unknown tool: ${toolName}`);
		}
	}
};

export default mcpService;
