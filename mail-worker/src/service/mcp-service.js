import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import dayjs from 'dayjs';
import orm from '../entity/orm';
import mcpToken from '../entity/mcp-token';
import account from '../entity/account';
import email from '../entity/email';
import userService from './user-service';
import accountService from './account-service';
import emailService from './email-service';
import permService from './perm-service';
import emailUtils from '../utils/email-utils';
import { emailConst, isDel, userConst } from '../const/entity-const';
import BizError from '../error/biz-error';

const MCP_PROTOCOL_VERSION = '2025-03-26';
const SERVER_INFO = {
	name: 'dovailo-mcp',
	version: '1.0.0'
};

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

const TOOL_DEFINITIONS = [
	{
		name: 'list_mailboxes',
		description: 'List all email addresses (mailboxes) belonging to the authenticated Dovailo user along with unread email counts.',
		inputSchema: {
			type: 'object',
			properties: {},
			additionalProperties: false
		}
	},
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
		name: 'list_emails',
		description: 'List or search emails in the user\'s inbox or sent folder. Returns subjects, senders, recipients, AI-extracted verification codes, timestamps, and text snippets.',
		inputSchema: {
			type: 'object',
			properties: {
				mailbox: {
					type: 'string',
					description: 'Optional mailbox email address to filter by'
				},
				folder: {
					type: 'string',
					enum: ['inbox', 'sent'],
					description: 'Folder to list (default: inbox)'
				},
				query: {
					type: 'string',
					description: 'Optional keyword to match in subject, sender, or body'
				},
				unreadOnly: {
					type: 'boolean',
					description: 'If true, only return unread emails'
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
		description: 'Fetch the full content, metadata, and extracted verification code of a specific email by its emailId.',
		inputSchema: {
			type: 'object',
			properties: {
				emailId: {
					type: 'integer',
					description: 'The numeric ID of the email to read'
				}
			},
			required: ['emailId'],
			additionalProperties: false
		}
	},
	{
		name: 'get_latest_verification_code',
		description: 'Find the most recent received email containing a verification code (optionally filtered by mailbox address or sender/subject keyword).',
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
		name: 'mark_email_read',
		description: 'Mark one or more emails as read.',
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
		name: 'delete_email',
		description: 'Delete one or more emails belonging to the user.',
		inputSchema: {
			type: 'object',
			properties: {
				emailIds: {
					type: 'array',
					items: { type: 'integer' },
					minItems: 1,
					description: 'Array of email IDs to delete'
				}
			},
			required: ['emailIds'],
			additionalProperties: false
		}
	},
	{
		name: 'send_email',
		description: 'Send an email from one of the user\'s mailboxes.',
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

async function hasUserPerm(c, userRow, permKey) {
	if (userRow.email === c.env.admin) return true;
	const keys = await permService.userPermKeys(c, userRow.userId);
	return keys.includes(permKey);
}

const mcpService = {
	async createTables(c) {
		await c.env.db.prepare(`
			CREATE TABLE IF NOT EXISTS mcp_token (
				token_id INTEGER PRIMARY KEY AUTOINCREMENT,
				user_id INTEGER NOT NULL,
				name TEXT NOT NULL DEFAULT '',
				token_hash TEXT NOT NULL UNIQUE,
				token_prefix TEXT NOT NULL DEFAULT '',
				create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
				last_used_time DATETIME
			)
		`).run();
		await c.env.db.prepare(`
			CREATE INDEX IF NOT EXISTS idx_mcp_token_user_id ON mcp_token(user_id)
		`).run();
	},

	async listTokens(c, userId) {
		await this.createTables(c);
		return orm(c)
			.select({
				tokenId: mcpToken.tokenId,
				name: mcpToken.name,
				tokenPrefix: mcpToken.tokenPrefix,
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
		const rawToken = generateRawToken();
		const tokenHash = await sha256Hex(rawToken);
		const tokenPrefix = rawToken.slice(0, 10) + '...';

		const row = await orm(c)
			.insert(mcpToken)
			.values({
				userId,
				name,
				tokenHash,
				tokenPrefix
			})
			.returning({
				tokenId: mcpToken.tokenId,
				name: mcpToken.name,
				tokenPrefix: mcpToken.tokenPrefix,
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

		return userRow;
	},

	async handleJsonRpc(c, payload, userRow) {
		if (!payload || payload.jsonrpc !== '2.0' || !payload.method) {
			return jsonRpcError(payload?.id, -32600, 'Invalid JSON-RPC 2.0 request');
		}

		const { id, method, params } = payload;

		// Notifications (no id) do not require a JSON-RPC result body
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
				instructions: 'Dovailo MCP server for managing mailboxes, reading/searching emails, extracting verification codes, and sending emails.'
			});
		}

		if (method === 'tools/list') {
			return jsonRpcResult(id, { tools: TOOL_DEFINITIONS });
		}

		if (method === 'tools/call') {
			const toolName = params?.name;
			const args = params?.arguments || {};
			try {
				const res = await this.callTool(c, toolName, args, userRow);
				return jsonRpcResult(id, res);
			} catch (e) {
				return jsonRpcResult(id, toolErr(e?.message || String(e)));
			}
		}

		return jsonRpcError(id, -32601, `Method not found: ${method}`);
	},

	async callTool(c, toolName, args, userRow) {
		const userId = userRow.userId;

		switch (toolName) {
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
						unreadCount: unreadMap.get(a.accountId) || 0
					}))
				});
			}

			case 'create_mailbox': {
				if (!await hasUserPerm(c, userRow, 'account:add')) {
					return toolErr('Permission denied: account:add');
				}
				const created = await accountService.add(c, { email: args.email }, userId);
				return toolOk({
					accountId: created.accountId,
					email: created.email,
					name: created.name
				});
			}

			case 'list_emails': {
				const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
				const folderType = args.folder === 'sent' ? emailConst.type.SEND : emailConst.type.RECEIVE;
				const conditions = [
					eq(email.userId, userId),
					eq(email.type, folderType),
					eq(email.isDel, isDel.NORMAL)
				];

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
						return toolOk({ emails: [], total: 0 });
					}
					conditions.push(eq(email.accountId, acc.accountId));
				}

				if (args.unreadOnly) {
					conditions.push(eq(email.unread, emailConst.unread.UNREAD));
				}

				if (args.query && String(args.query).trim()) {
					const pattern = `%${String(args.query).trim()}%`;
					conditions.push(sql`(
						${email.subject} LIKE ${pattern}
						OR ${email.sendEmail} LIKE ${pattern}
						OR ${email.name} LIKE ${pattern}
						OR ${email.text} LIKE ${pattern}
						OR ${email.content} LIKE ${pattern}
					)`);
				}

				const rows = await orm(c)
					.select({
						emailId: email.emailId,
						from: email.sendEmail,
						fromName: email.name,
						to: email.toEmail,
						subject: email.subject,
						code: email.code,
						unread: email.unread,
						text: email.text,
						content: email.content,
						createTime: email.createTime
					})
					.from(email)
					.where(and(...conditions))
					.orderBy(desc(email.emailId))
					.limit(limit)
					.all();

				return toolOk({
					emails: rows.map((r) => {
						const plain = (r.text || emailUtils.htmlToText(r.content || '') || '').trim();
						return {
							emailId: r.emailId,
							from: r.from,
							fromName: r.fromName,
							to: r.to,
							subject: r.subject,
							verificationCode: r.code || null,
							unread: r.unread === emailConst.unread.UNREAD,
							createTime: r.createTime,
							snippet: plain.slice(0, 220)
						};
					})
				});
			}

			case 'get_email': {
				const emailId = Number(args.emailId);
				if (!emailId) return toolErr('emailId is required');
				const row = await orm(c)
					.select()
					.from(email)
					.where(and(eq(email.emailId, emailId), eq(email.userId, userId), eq(email.isDel, isDel.NORMAL)))
					.get();
				if (!row) return toolErr('Email not found');
				return toolOk({
					emailId: row.emailId,
					from: row.sendEmail,
					fromName: row.name,
					to: row.toEmail,
					subject: row.subject,
					verificationCode: row.code || null,
					unread: row.unread === emailConst.unread.UNREAD,
					createTime: row.createTime,
					text: row.text || emailUtils.htmlToText(row.content || ''),
					html: row.content || ''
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
					const pattern = `%${String(args.query).trim()}%`;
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
				return toolOk({
					found: true,
					...row
				});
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

			case 'delete_email': {
				if (!await hasUserPerm(c, userRow, 'email:delete')) {
					return toolErr('Permission denied: email:delete');
				}
				const ids = (args.emailIds || []).map(Number).filter(Boolean);
				if (!ids.length) return toolErr('emailIds must be a non-empty array');
				await emailService.delete(c, { emailIds: ids.join(',') }, userId);
				return toolOk({ deleted: ids });
			}

			case 'send_email': {
				if (!await hasUserPerm(c, userRow, 'email:send')) {
					return toolErr('Permission denied: email:send');
				}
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
					subject: args.subject,
					text: textBody,
					content: htmlBody,
					attachments: []
				}, userId);

				return toolOk({ sent: true, from: senderAcc.email, to: toList, subject: args.subject });
			}

			default:
				throw new BizError(`Unknown tool: ${toolName}`);
		}
	}
};

export default mcpService;
