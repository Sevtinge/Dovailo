import { and, eq } from 'drizzle-orm';
import orm from '../entity/orm';
import emailEntity from '../entity/email';
import emailUtils from '../utils/email-utils';
import settingService from './setting-service';
import BizError from '../error/biz-error';
import { settingConst } from '../const/entity-const';

const DEFAULT_WORKERS_AI_MODEL = '@cf/meta/llama-3.1-8b-instruct-fast';
const MAX_EMAIL_BODY_CHARS = 12000;

const TARGET_LANG_LABELS = {
	'zh-CN': 'Simplified Chinese (简体中文)',
	zh: 'Simplified Chinese (简体中文)',
	'zh-TW': 'Traditional Chinese (繁體中文)',
	en: 'English',
	ja: 'Japanese (日本語)',
	ko: 'Korean (한국어)',
	fr: 'French (Français)',
	de: 'German (Deutsch)',
	es: 'Spanish (Español)'
};

function buildOpenAiEndpoint(baseUrl) {
	const cleaned = String(baseUrl || '').trim().replace(/\/+$/, '');
	if (!cleaned) return '';
	if (cleaned.endsWith('/chat/completions')) {
		return cleaned;
	}
	return `${cleaned}/chat/completions`;
}

function extractWorkersAiText(result) {
	if (typeof result === 'string') return result;
	if (typeof result?.response === 'string') return result.response;
	const choiceContent = result?.choices?.[0]?.message?.content;
	if (typeof choiceContent === 'string') return choiceContent;
	return '';
}

function parseJsonObjectLoose(raw) {
	const text = String(raw || '').trim();
	if (!text) return null;
	const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
	const candidate = (fenced ? fenced[1] : text).trim();
	try {
		return JSON.parse(candidate);
	} catch {
		const start = candidate.indexOf('{');
		const end = candidate.lastIndexOf('}');
		if (start !== -1 && end > start) {
			try {
				return JSON.parse(candidate.slice(start, end + 1));
			} catch {
				return null;
			}
		}
		return null;
	}
}

const aiService = {
	async callWorkersAi(c, aiConfig, { messages, maxTokens = 512, temperature = 0.2 }) {
		if (!c.env?.ai) {
			throw new Error('Cloudflare Workers AI binding is not configured');
		}
		const model = aiConfig.workersAiModel || c.env.ai_model || DEFAULT_WORKERS_AI_MODEL;
		const result = await c.env.ai.run(model, {
			messages,
			temperature,
			max_tokens: maxTokens
		});
		const text = extractWorkersAiText(result).trim();
		if (!text) {
			throw new Error('Workers AI returned an empty response');
		}
		return {
			text,
			provider: 'workers_ai',
			model
		};
	},

	async callThirdPartyApi(aiConfig, { messages, maxTokens = 512, temperature = 0.2 }) {
		const endpoint = buildOpenAiEndpoint(aiConfig.apiBaseUrl);
		const apiKey = String(aiConfig.apiKey || '').trim();
		const model = String(aiConfig.apiModel || '').trim();

		if (!endpoint || !apiKey || !model) {
			throw new Error('Third-party OpenAI-compatible API is not fully configured');
		}

		const resp = await fetch(endpoint, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${apiKey}`
			},
			body: JSON.stringify({
				model,
				messages,
				temperature,
				max_tokens: maxTokens
			}),
			signal: AbortSignal.timeout(45000)
		});

		if (!resp.ok) {
			const errText = await resp.text().catch(() => '');
			throw new Error(`Third-party AI API error (${resp.status}): ${errText.slice(0, 240)}`);
		}

		const data = await resp.json();
		const content = data?.choices?.[0]?.message?.content;
		const text = Array.isArray(content)
			? content.map(part => (typeof part === 'string' ? part : part?.text || '')).join('').trim()
			: String(content || '').trim();

		if (!text) {
			throw new Error('Third-party AI API returned an empty response');
		}

		return {
			text,
			provider: 'openai',
			model: data?.model || model
		};
	},

	async runChatCompletion(c, { messages, maxTokens = 512, temperature = 0.2 }, overrideConfig = null) {
		const settingRow = await settingService.query(c);
		const savedConfig = settingService.normalizeAiConfig(settingRow.aiConfig);
		const aiConfig = overrideConfig ? settingService.normalizeAiConfig({ ...savedConfig, ...overrideConfig }) : savedConfig;

		const hasWorkersAi = Boolean(c.env?.ai);
		const hasThirdParty = Boolean(aiConfig.apiBaseUrl && aiConfig.apiKey && aiConfig.apiModel);
		const provider = aiConfig.provider || 'auto';

		if (provider === 'workers_ai') {
			if (!hasWorkersAi) {
				throw new BizError('Workers AI 未绑定，请先绑定 AI 或切换为第三方 API');
			}
			return this.callWorkersAi(c, aiConfig, { messages, maxTokens, temperature });
		}

		if (provider === 'openai') {
			if (!hasThirdParty) {
				throw new BizError('第三方 AI API 未完整配置（需填写 Base URL、API Key 和模型名）');
			}
			return this.callThirdPartyApi(aiConfig, { messages, maxTokens, temperature });
		}

		// provider === 'auto': 优先 Workers AI，失败或未绑定时自动回退至第三方 OpenAI 兼容 API
		let workersErr = null;
		if (hasWorkersAi) {
			try {
				return await this.callWorkersAi(c, aiConfig, { messages, maxTokens, temperature });
			} catch (e) {
				workersErr = e;
				console.warn('Workers AI failed, attempting third-party fallback:', e?.message || e);
			}
		}

		if (hasThirdParty) {
			return this.callThirdPartyApi(aiConfig, { messages, maxTokens, temperature });
		}

		if (workersErr) {
			throw new BizError(`Workers AI 调用失败：${workersErr.message || workersErr}`);
		}
		throw new BizError('未配置可用的 AI 服务（请绑定 Cloudflare Workers AI 或配置第三方 OpenAI 兼容 API）');
	},

	async loadEmailForAi(c, emailId, userId) {
		const id = Number(emailId);
		if (!Number.isInteger(id) || id <= 0) {
			throw new BizError('Invalid emailId');
		}

		const isAdmin = c.get?.('user')?.email === c.env?.admin;
		const whereCond = isAdmin
			? eq(emailEntity.emailId, id)
			: and(eq(emailEntity.emailId, id), eq(emailEntity.userId, userId));

		const row = await orm(c).select().from(emailEntity).where(whereCond).get();
		if (!row) {
			throw new BizError('邮件不存在或无权限访问', 404);
		}

		const subject = String(row.subject || '').trim();
		const text = emailUtils.formatText(row.text || '');
		const htmlText = emailUtils.htmlToText(row.content || '');
		const body = (htmlText || text || '').trim().slice(0, MAX_EMAIL_BODY_CHARS);

		if (!subject && !body) {
			throw new BizError('邮件内容为空，无法进行 AI 处理');
		}

		return {
			row,
			subject,
			body
		};
	},

	async ensureAssistantEnabled(c) {
		const settingRow = await settingService.query(c);
		const aiConfig = settingService.normalizeAiConfig(settingRow.aiConfig);
		if (aiConfig.summaryEnabled === false) {
			throw new BizError('管理员已关闭邮件 AI 摘要与翻译功能', 403);
		}
	},

	async summarizeEmail(c, params, userId) {
		await this.ensureAssistantEnabled(c);
		const { subject, body, row } = await this.loadEmailForAi(c, params?.emailId, userId);
		const lang = String(params?.lang || 'zh').toLowerCase().startsWith('en') ? 'en' : 'zh';

		const systemPrompt = lang === 'en'
			? 'You are a concise email assistant. Summarize the email clearly in English. Output:\n1. One-sentence core takeaway\n2. 2-5 bullet points with key facts (dates, deadlines, amounts, action items, links/codes if relevant).\nBe factual and do not invent information.'
			: '你是一个高效的邮件助手。请用简体中文对邮件进行精炼总结。输出格式：\n1. 一句话核心结论\n2. 2～5 条关键要点（提取时间、截止日期、金额、待办事项或关键链接/验证码）。\n只基于邮件原文总结，不要编造内容。';

		const userPrompt = `From: ${row.name || ''} <${row.sendEmail || ''}>\nSubject: ${subject}\n\n${body}`;

		const res = await this.runChatCompletion(c, {
			messages: [
				{ role: 'system', content: systemPrompt },
				{ role: 'user', content: userPrompt }
			],
			maxTokens: 600,
			temperature: 0.2
		});

		return {
			emailId: row.emailId,
			summary: res.text,
			provider: res.provider,
			model: res.model
		};
	},

	async translateEmail(c, params, userId) {
		await this.ensureAssistantEnabled(c);
		const { subject, body, row } = await this.loadEmailForAi(c, params?.emailId, userId);
		const targetLang = String(params?.targetLang || 'zh-CN').trim() || 'zh-CN';
		const langLabel = TARGET_LANG_LABELS[targetLang] || targetLang;

		const systemPrompt = `You are a professional email translator. Translate the email subject and body accurately into ${langLabel}. Keep paragraph structure, preserve URLs, email addresses, verification codes, and proper nouns accurately. Return ONLY a valid JSON object with keys "subject" and "content" (plain text with line breaks). Do not include any extra commentary.`;

		const userPrompt = JSON.stringify({
			subject,
			content: body
		});

		const res = await this.runChatCompletion(c, {
			messages: [
				{ role: 'system', content: systemPrompt },
				{ role: 'user', content: userPrompt }
			],
			maxTokens: 1600,
			temperature: 0.1
		});

		const parsed = parseJsonObjectLoose(res.text);
		const translatedSubject = typeof parsed?.subject === 'string' ? parsed.subject.trim() : subject;
		const translatedContent = typeof parsed?.content === 'string' ? parsed.content.trim() : res.text;

		return {
			emailId: row.emailId,
			targetLang,
			translatedSubject,
			translatedContent,
			provider: res.provider,
			model: res.model
		};
	},

	async testAiConfig(c, params = {}) {
		const settingRow = await settingService.query(c);
		const savedConfig = settingService.normalizeAiConfig(settingRow.aiConfig);
		const incoming = params?.aiConfig || params || {};
		const merged = {
			...savedConfig,
			...incoming
		};
		if (incoming.clearApiKey) {
			merged.apiKey = '';
		} else if (!incoming.apiKey || String(incoming.apiKey).includes('******')) {
			merged.apiKey = savedConfig.apiKey;
		}

		const start = Date.now();
		const res = await this.runChatCompletion(
			c,
			{
				messages: [
					{ role: 'system', content: 'You are a connectivity test responder.' },
					{ role: 'user', content: 'Reply with OK.' }
				],
				maxTokens: 16,
				temperature: 0
			},
			merged
		);

		return {
			ok: true,
			provider: res.provider,
			model: res.model,
			latencyMs: Date.now() - start,
			reply: res.text.slice(0, 60)
		};
	},

	async extractCode(c, email, options = {}) {
		if (!this.shouldExtractCode(options.aiCode, options.aiCodeFilter, email)) {
			return '';
		}

		try {
			const subject = email.subject || '';
			const text = emailUtils.formatText(email.text || '');
			const htmlText = emailUtils.htmlToText(email.html || '');
			const body = (htmlText || text).slice(0, 6000);

			if (!subject && !body) {
				return '';
			}

			const res = await this.runChatCompletion(c, {
				messages: [
					{
						role: 'system',
						content: 'You extract verification codes from emails. Return only JSON like {"code":"12345678"} or {"code":""}. The code must be 8 characters or fewer and must not contain spaces. If the code is longer than 8 characters or contains spaces, return {"code":""}. Do not explain.'
					},
					{
						role: 'user',
						content: `Subject: ${subject}\n\n${body}`
					}
				],
				temperature: 0,
				maxTokens: 32
			});

			const json = parseJsonObjectLoose(res.text);
			if (!json || typeof json.code !== 'string') {
				return '';
			}

			if (json.code.length > 8 || /\s/.test(json.code)) {
				return '';
			}

			return json.code;
		} catch (e) {
			console.error('验证码提取失败: ', e);
			return '';
		}
	},

	shouldExtractCode(aiCode, aiCodeFilterStr, email) {
		if (aiCode !== settingConst.aiCode.OPEN) {
			return false;
		}

		const filterList = aiCodeFilterStr ? aiCodeFilterStr.split(',').map(item => item.trim().toLowerCase()).filter(Boolean) : [];

		if (filterList.length === 0) {
			return true;
		}

		const fromEmail = (email.from?.address || '').trim().toLowerCase();
		const fromDomain = emailUtils.getDomain(fromEmail).toLowerCase();

		return filterList.some(item => item === fromEmail || item === fromDomain);
	}
};

export default aiService;
