import KvConst from '../const/kv-const';
import setting from '../entity/setting';
import orm from '../entity/orm';
import {verifyRecordType} from '../const/entity-const';
import fileUtils from '../utils/file-utils';
import r2Service from './r2-service';
import constant from '../const/constant';
import BizError from '../error/biz-error';
import {t} from '../i18n/i18n'
import verifyRecordService from './verify-record-service';
import userContext from '../security/user-context';
import domainUtils from '../utils/domain-uitls';

function isMissingColumnError(e) {
	return [e?.message, e?.cause?.message].some(
		msg => typeof msg === 'string' && (msg.includes('no such column') || msg.includes('has no column named'))
	);
}

function isDuplicateColumnError(e) {
	return [e?.message, e?.cause?.message].some(
		msg => typeof msg === 'string' && msg.includes('duplicate column')
	);
}

const settingService = {

	async ensureLoginUiColumn(c) {
		try {
			await c.env.db.prepare(`ALTER TABLE setting ADD COLUMN login_ui TEXT NOT NULL DEFAULT '{}';`).run();
		} catch (e) {
			if (!isDuplicateColumnError(e)) {
				console.warn('ensureLoginUiColumn:', e?.cause?.message || e?.message);
			}
		}
	},

	async ensureAiConfigColumn(c) {
		try {
			await c.env.db.prepare(`ALTER TABLE setting ADD COLUMN ai_config TEXT NOT NULL DEFAULT '{}';`).run();
		} catch (e) {
			if (!isDuplicateColumnError(e)) {
				console.warn('ensureAiConfigColumn:', e?.cause?.message || e?.message);
			}
		}
	},

	async ensureThemeConfigColumn(c) {
		try {
			await c.env.db.prepare(`ALTER TABLE setting ADD COLUMN theme_config TEXT NOT NULL DEFAULT '{}';`).run();
		} catch (e) {
			if (!isDuplicateColumnError(e)) {
				console.warn('ensureThemeConfigColumn:', e?.cause?.message || e?.message);
			}
		}
	},

	normalizeThemeConfig(raw) {
		let parsed = {};
		if (typeof raw === 'string') {
			try {
				parsed = raw ? JSON.parse(raw) : {};
			} catch {
				parsed = {};
			}
		} else if (raw && typeof raw === 'object') {
			parsed = raw;
		}
		const themes = Array.isArray(parsed.themes) ? parsed.themes.filter(t => t && typeof t === 'object' && t.id) : [];
		const activeThemeId = typeof parsed.activeThemeId === 'string' && themes.some(t => t.id === parsed.activeThemeId)
			? parsed.activeThemeId
			: '';
		return {
			activeThemeId,
			allowUserSwitch: parsed.allowUserSwitch !== false,
			themes
		};
	},

	normalizeAiConfig(raw) {
		let parsed = {};
		if (typeof raw === 'string') {
			try {
				parsed = raw ? JSON.parse(raw) : {};
			} catch {
				parsed = {};
			}
		} else if (raw && typeof raw === 'object') {
			parsed = raw;
		}
		const provider = ['auto', 'workers_ai', 'openai'].includes(parsed.provider) ? parsed.provider : 'auto';
		return {
			summaryEnabled: parsed.summaryEnabled !== false,
			provider,
			workersAiModel: String(parsed.workersAiModel || '').trim(),
			apiBaseUrl: String(parsed.apiBaseUrl || '').trim(),
			apiKey: String(parsed.apiKey || '').trim(),
			apiModel: String(parsed.apiModel || '').trim()
		};
	},

	async refresh(c) {
		let settingRow;
		try {
			settingRow = await orm(c).select().from(setting).get();
			// D1 DQS fallback: missing columns in SELECT can silently return the literal column name
			if (settingRow && (settingRow.loginUi === 'login_ui' || settingRow.aiConfig === 'ai_config' || settingRow.themeConfig === 'theme_config')) {
				await this.ensureLoginUiColumn(c);
				await this.ensureAiConfigColumn(c);
				await this.ensureThemeConfigColumn(c);
				settingRow = await orm(c).select().from(setting).get();
			}
		} catch (e) {
			if (isMissingColumnError(e)) {
				await this.ensureLoginUiColumn(c);
				await this.ensureAiConfigColumn(c);
				await this.ensureThemeConfigColumn(c);
				settingRow = await orm(c).select().from(setting).get();
			} else {
				throw e;
			}
		}
		settingRow.resendTokens = JSON.parse(settingRow.resendTokens);
		try {
			settingRow.loginUi = settingRow.loginUi ? JSON.parse(settingRow.loginUi) : {};
		} catch {
			settingRow.loginUi = {};
		}
		settingRow.aiConfig = this.normalizeAiConfig(settingRow.aiConfig);
		settingRow.themeConfig = this.normalizeThemeConfig(settingRow.themeConfig);
		settingRow.r2Domain = '';
		c.set('setting', settingRow);
		await c.env.kv.put(KvConst.SETTING, JSON.stringify(settingRow));
	},

	async query(c) {

		if (c.get?.('setting')) {
			return c.get('setting')
		}

		const setting = await c.env.kv.get(KvConst.SETTING, { type: 'json' });

		if (!setting) {
			throw new BizError('数据库未初始化 Database not initialized.');
		}

		let domainList = c.env.domain;

		if (typeof domainList === 'string') {
			try {
				domainList = JSON.parse(domainList)
			} catch (error) {
				throw new BizError(t('notJsonDomain'));
			}
		}

		if (!c.env.domain) {
			throw new BizError(t('noDomainVariable'));
		}

		domainList = domainList.map(item => '@' + item);
		setting.domainList = domainList;

		let projectLink = c.env.project_link;
		if (typeof projectLink === 'string' && projectLink === 'false') {
			projectLink = false
		} else if (projectLink === false) {
			projectLink = false
		} else {
			projectLink = true
		}

		setting.projectLink = projectLink;

		setting.emailPrefixFilter = setting.emailPrefixFilter.split(",").filter(Boolean);
		setting.autoRefresh = Number(setting.autoRefresh) === 1 ? 1 : 2; // 1 关闭，2 开启
		setting.aiConfig = this.normalizeAiConfig(setting.aiConfig);
		setting.themeConfig = this.normalizeThemeConfig(setting.themeConfig);

		c.set?.('setting', setting);
		return setting;
	},

	async get(c) {

		const [settingRowRaw, recordList] = await Promise.all([
			await this.query(c),
			verifyRecordService.selectListByIP(c)
		]);

		const settingRow = {
			...settingRowRaw,
			resendTokens: { ...(settingRowRaw.resendTokens || {}) },
			aiConfig: this.normalizeAiConfig(settingRowRaw.aiConfig),
			themeConfig: this.normalizeThemeConfig(settingRowRaw.themeConfig)
		};

		settingRow.secretKey = settingRow.secretKey ? `${settingRow.secretKey.slice(0, 6)}******` : null;

		Object.keys(settingRow.resendTokens).forEach(key => {
			settingRow.resendTokens[key] = `${settingRow.resendTokens[key].slice(0, 12)}******`;
		});

		settingRow.s3AccessKey = settingRow.s3AccessKey ? `${settingRow.s3AccessKey.slice(0, 12)}******` : null;
		settingRow.s3SecretKey = settingRow.s3SecretKey ? `${settingRow.s3SecretKey.slice(0, 12)}******` : null;
		settingRow.tgBotToken = settingRow.tgBotToken ? `${settingRow.tgBotToken.slice(0, 20)}******` : null;
		settingRow.hasR2 = !!c.env.r2
		settingRow.hasCfEmail = !!c.env.email
		settingRow.hasWorkersAi = !!c.env.ai
		const hasThirdPartyApiKey = Boolean(settingRow.aiConfig.apiKey);
		settingRow.aiConfig = {
			...settingRow.aiConfig,
			hasApiKey: hasThirdPartyApiKey,
			apiKey: hasThirdPartyApiKey ? `${settingRow.aiConfig.apiKey.slice(0, 6)}******` : ''
		};

		let regVerifyOpen = false
		let addVerifyOpen = false

		recordList.forEach(row => {
			if (row.type === verifyRecordType.REG) {
				regVerifyOpen = row.count >= settingRow.regVerifyCount
			}
			if (row.type === verifyRecordType.ADD) {
				addVerifyOpen = row.count >= settingRow.addVerifyCount
			}
		})

		settingRow.regVerifyOpen = regVerifyOpen
		settingRow.addVerifyOpen = addVerifyOpen

		settingRow.storageType = await r2Service.storageType(c);

		return settingRow;
	},

	async set(c, params) {
		const settingData = await this.query(c);
		let resendTokens = { ...settingData.resendTokens, ...params.resendTokens };
		Object.keys(resendTokens).forEach(domain => {
			if (!resendTokens[domain]) delete resendTokens[domain];
		});

		if (Array.isArray(params.emailPrefixFilter)) {
			params.emailPrefixFilter = params.emailPrefixFilter + '';
		}

		if (Array.isArray(params.aiCodeFilter)) {
			params.aiCodeFilter = params.aiCodeFilter + '';
		}

		if (params.webhookUrl !== undefined) {
			params.webhookUrl = domainUtils.toOssDomain(params.webhookUrl) || '';
		}

		params.resendTokens = JSON.stringify(resendTokens);

		if (params.autoRefresh !== undefined) {
			params.autoRefresh = Number(params.autoRefresh) === 1 ? 1 : 2;
		}

		if (params.loginUi !== undefined) {
			params.loginUi = typeof params.loginUi === 'string'
				? params.loginUi
				: JSON.stringify(params.loginUi || {});
		}

		if (params.aiConfig !== undefined) {
			const existingAi = this.normalizeAiConfig(settingData.aiConfig);
			const incoming = typeof params.aiConfig === 'string'
				? this.normalizeAiConfig(params.aiConfig)
				: (params.aiConfig || {});
			const merged = {
				...existingAi,
				...incoming
			};
			if (incoming.clearApiKey) {
				merged.apiKey = '';
			} else if (!incoming.apiKey || String(incoming.apiKey).includes('******')) {
				merged.apiKey = existingAi.apiKey;
			}
			delete merged.clearApiKey;
			delete merged.hasApiKey;
			params.aiConfig = JSON.stringify(this.normalizeAiConfig(merged));
		}

		if (params.themeConfig !== undefined) {
			params.themeConfig = typeof params.themeConfig === 'string'
				? params.themeConfig
				: JSON.stringify(this.normalizeThemeConfig(params.themeConfig));
		}

		try {
			await orm(c).update(setting).set({ ...params }).returning().get();
		} catch (e) {
			if (isMissingColumnError(e)) {
				await this.ensureLoginUiColumn(c);
				await this.ensureAiConfigColumn(c);
				await this.ensureThemeConfigColumn(c);
				await orm(c).update(setting).set({ ...params }).returning().get();
			} else {
				throw e;
			}
		}
		await this.refresh(c);
	},

	async deleteBackground(c) {

		const { background } = await this.query(c);
		if (!background) return

		if (background.startsWith('http')) {
			await orm(c).update(setting).set({ background: '' }).run();
			await this.refresh(c)
			return;
		}

		if (background) {
			await r2Service.delete(c,background)
			await orm(c).update(setting).set({ background: '' }).run();
			await this.refresh(c)
		}
	},

	async setBackground(c, params) {

		let { background } = params

		await this.deleteBackground(c);

		if (background && !background.startsWith('http')) {

			const file = fileUtils.base64ToFile(background)

			const arrayBuffer = await file.arrayBuffer();
			background = constant.BACKGROUND_PREFIX + await fileUtils.getBuffHash(arrayBuffer) + fileUtils.getExtFileName(file.name);


			await r2Service.putObj(c, background, arrayBuffer, {
				contentType: file.type,
				cacheControl: `public, max-age=31536000, immutable`,
				contentDisposition: `inline; filename="${file.name}"`
			});

		}

		await orm(c).update(setting).set({ background }).run();
		await this.refresh(c);
		return background;
	},


	async setBlacklist(c, params) {
		const { blackSubject, blackContent, blackFrom  } = params
		await orm(c).update(setting).set({ blackSubject, blackContent, blackFrom }).run();
		await this.refresh(c);
		return this.get(c);
	},

	async setThemeConfig(c, themeConfig) {
		const normalized = this.normalizeThemeConfig(themeConfig);
		const serialized = JSON.stringify(normalized);
		try {
			await orm(c).update(setting).set({ themeConfig: serialized }).run();
		} catch (e) {
			if (isMissingColumnError(e)) {
				await this.ensureThemeConfigColumn(c);
				await orm(c).update(setting).set({ themeConfig: serialized }).run();
			} else {
				throw e;
			}
		}
		await this.refresh(c);
		return normalized;
	},

	async websiteConfig(c) {

		const settingRow = await this.get(c);
		const token = await userContext.getToken(c);
		const rawThemeConfig = this.normalizeThemeConfig(settingRow.themeConfig);
		const allowCustomTheme = !(c.env.allow_custom_theme === false || String(c.env.allow_custom_theme || '').toLowerCase() === 'false');
		const publicThemeConfig = {
			activeThemeId: rawThemeConfig.activeThemeId || '',
			allowUserSwitch: rawThemeConfig.allowUserSwitch !== false,
			allowUpload: allowCustomTheme,
			themes: (rawThemeConfig.themes || []).map(item => ({
				id: item.id,
				name: item.name,
				version: item.version,
				specVersion: item.specVersion || 1,
				author: item.author || '',
				description: item.description || '',
				revision: item.revision || '',
				prefix: item.prefix || '',
				preview: item.preview || '',
				entry: item.entry || '',
				styles: Array.isArray(item.styles) ? item.styles : [],
				variables: item.variables || { light: {}, dark: {} },
				slots: Array.isArray(item.slots) ? item.slots : [],
				widgets: Array.isArray(item.widgets) ? item.widgets : [],
				uploadedAt: item.uploadedAt || ''
			}))
		};

		return {
			register: settingRow.register,
			title: settingRow.title,
			manyEmail: settingRow.manyEmail,
			addEmail: settingRow.addEmail,
			autoRefresh: settingRow.autoRefresh,
			addEmailVerify: settingRow.addEmailVerify,
			registerVerify: settingRow.registerVerify,
			send: settingRow.send,
			r2Domain: settingRow.r2Domain,
			siteKey: settingRow.siteKey,
			background: settingRow.background,
			loginOpacity: settingRow.loginOpacity,
			domainList: settingRow.loginDomain === 1 && !token ? [] : settingRow.domainList,
			regKey: settingRow.regKey,
			regVerifyOpen: settingRow.regVerifyOpen,
			addVerifyOpen: settingRow.addVerifyOpen,
			noticeTitle: settingRow.noticeTitle,
			noticeContent: settingRow.noticeContent,
			noticeType: settingRow.noticeType,
			noticeDuration: settingRow.noticeDuration,
			noticePosition: settingRow.noticePosition,
			noticeWidth: settingRow.noticeWidth,
			noticeOffset: settingRow.noticeOffset,
			notice: settingRow.notice,
			loginDomain: settingRow.loginDomain,
			linuxdoClientId: settingRow.linuxdoClientId,
			linuxdoSwitch: settingRow.linuxdoSwitch,
			githubClientId: settingRow.githubClientId,
			githubSwitch: settingRow.githubSwitch,
			googleClientId: settingRow.googleClientId,
			googleSwitch: settingRow.googleSwitch,
			minEmailPrefix: settingRow.minEmailPrefix,
			projectLink: settingRow.projectLink,
			loginUi: settingRow.loginUi || {},
			themeConfig: publicThemeConfig,
			aiAssistantEnabled: Boolean(
				settingRow.aiConfig?.summaryEnabled !== false &&
				(settingRow.hasWorkersAi || (settingRow.aiConfig?.apiBaseUrl && settingRow.aiConfig?.hasApiKey && settingRow.aiConfig?.apiModel))
			)
		};
	},

};

export default settingService;
