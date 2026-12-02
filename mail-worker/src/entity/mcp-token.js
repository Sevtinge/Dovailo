import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const mcpToken = sqliteTable('mcp_token', {
	tokenId: integer('token_id').primaryKey({ autoIncrement: true }),
	userId: integer('user_id').notNull(),
	name: text('name').default('').notNull(),
	tokenHash: text('token_hash').notNull(),
	tokenPrefix: text('token_prefix').default('').notNull(),
	scope: text('scope').default('read_write').notNull(),
	createTime: text('create_time').default(sql`CURRENT_TIMESTAMP`),
	lastUsedTime: text('last_used_time')
});

export default mcpToken;
