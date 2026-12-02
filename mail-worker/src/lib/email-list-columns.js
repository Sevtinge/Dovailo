import { getTableColumns, sql } from 'drizzle-orm';
import email from '../entity/email';

export const EMAIL_LIST_TEXT_LEN = 300;
const BRIEF_TEXT_SQL_LEN = 600;

/**
 * 轻量截取 HTML 用于生成摘要：
 * - 去掉原先 6 层嵌套 SQLite replace() 全文拷贝
 * - 若包含 <body / <BODY，利用 SQLite 原生 instr() 零分配跳过巨型 <head><style> 区域，仅传输最多 32KB
 * - 片段型 HTML 最多传输 64KB，由 Worker 单遍早退扫描器在收集满 300 字后立即终止
 */
export function sqlBriefContent(textCol = email.text, contentCol = email.content) {
	return sql`CASE
		WHEN trim(coalesce(${textCol}, '')) != '' THEN NULL
		WHEN instr(${contentCol}, '<body') > 0 THEN substr(${contentCol}, instr(${contentCol}, '<body'), 32768)
		WHEN instr(${contentCol}, '<BODY') > 0 THEN substr(${contentCol}, instr(${contentCol}, '<BODY'), 32768)
		ELSE substr(${contentCol}, 1, 65536)
	END`;
}

export function sqlBriefText(textCol = email.text, maxChars = BRIEF_TEXT_SQL_LEN) {
	return sql`substr(coalesce(${textCol}, ''), 1, ${maxChars})`;
}

/** 完整查询：列表与详情字段（排除体积较大的 rawHeaders，按需通过 /email/raw 查询） */
const { rawHeaders: _omitRawHeaders, ...restEmailColumns } = getTableColumns(email);
export const emailListColumns = restEmailColumns;

/** 摘要查询：列表 + 详情头部；有 text 则不读 content，响应里经 applyListText 后不返回 text/content */
export const emailBriefColumns = {
	emailId: email.emailId,
	sendEmail: email.sendEmail,
	name: email.name,
	subject: email.subject,
	code: email.code,
	recipient: email.recipient,
	cc: email.cc,
	toEmail: email.toEmail,
	type: email.type,
	status: email.status,
	message: email.message,
	unread: email.unread,
	createTime: email.createTime,
	isDel: email.isDel,
	deleteTime: email.deleteTime,
	content: sqlBriefContent(email.text, email.content).as('content'),
	text: sqlBriefText(email.text).as('text'),
};
