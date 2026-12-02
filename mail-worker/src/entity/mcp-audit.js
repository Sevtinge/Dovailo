import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const mcpAuditConfig = sqliteTable('mcp_audit_config', {
	userId: integer('user_id').primaryKey(),
	enabled: integer('enabled').default(0).notNull(),
	updateTime: text('update_time').default(sql`CURRENT_TIMESTAMP`)
});

export const mcpAuditLog = sqliteTable('mcp_audit_log', {
	logId: integer('log_id').primaryKey({ autoIncrement: true }),
	userId: integer('user_id').notNull(),
	tokenId: integer('token_id').default(0).notNull(),
	tokenName: text('token_name').default('').notNull(),
	toolName: text('tool_name').default('').notNull(),
	argsSummary: text('args_summary').default('').notNull(),
	status: integer('status').default(0).notNull(),
	errorMsg: text('error_msg').default('').notNull(),
	durationMs: integer('duration_ms').default(0).notNull(),
	createTime: text('create_time').default(sql`CURRENT_TIMESTAMP`).notNull()
});

export default { mcpAuditConfig, mcpAuditLog };
