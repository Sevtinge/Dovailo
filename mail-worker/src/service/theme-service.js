import KvConst from '../const/kv-const';
import constant from '../const/constant';
import BizError from '../error/biz-error';
import r2Service from './r2-service';
import settingService from './setting-service';

const THEME_ID_REGEX = /^[a-z0-9][a-z0-9-]{1,47}$/;
const RESERVED_THEME_IDS = new Set(['default', 'builtin', 'system', 'safe', 'none']);
const ALLOWED_SLOTS = new Set([
	'layout',
	'aside',
	'header',
	'mobile-subnav',
	'mobile-tabbar',
	'login',
	'email',
	'content',
	'star',
	'trash',
	'send',
	'draft',
	'404'
]);
const ALLOWED_WIDGETS = new Set(['app-root', 'header-extra', 'login-extra']);
const CSS_VAR_KEY_REGEX = /^--[a-zA-Z0-9_-]{1,64}$/;
const MAX_THEMES = 20;
const MAX_FILES_PER_THEME = 80;
const MAX_SINGLE_FILE_BYTES = 2 * 1024 * 1024; // 2MB
const MAX_TOTAL_BYTES_KV = 5 * 1024 * 1024; // 5MB
const MAX_TOTAL_BYTES_OSS = 15 * 1024 * 1024; // 15MB
const UPLOAD_SESSION_TTL = 600; // 10 min

const EXT_MIME_MAP = {
	'.js': 'application/javascript; charset=utf-8',
	'.mjs': 'application/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.webp': 'image/webp',
	'.gif': 'image/gif',
	'.svg': 'image/svg+xml; charset=utf-8',
	'.ico': 'image/x-icon',
	'.woff': 'font/woff',
	'.woff2': 'font/woff2',
	'.ttf': 'font/ttf',
	'.otf': 'font/otf'
};

function randomHex(bytes = 8) {
	const arr = new Uint8Array(bytes);
	crypto.getRandomValues(arr);
	return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
}

function getExtLower(path) {
	const dot = path.lastIndexOf('.');
	if (dot < 0) return '';
	return path.slice(dot).toLowerCase();
}

function sanitizeRelPath(rawPath) {
	if (typeof rawPath !== 'string') {
		throw new BizError('主题文件路径无效 / Invalid theme file path', 400);
	}
	const normalized = rawPath.replace(/\\/g, '/').replace(/^\.\//, '').trim();
	if (!normalized || normalized.length > 180) {
		throw new BizError(`文件路径长度无效: ${rawPath}`, 400);
	}
	if (normalized.startsWith('/') || normalized.endsWith('/') || normalized.includes('\0')) {
		throw new BizError(`非法文件路径: ${rawPath}`, 400);
	}
	const segments = normalized.split('/');
	for (const seg of segments) {
		if (!seg || seg === '.' || seg === '..' || seg.startsWith('.') || seg === '__MACOSX') {
			throw new BizError(`不允许的文件路径段: ${rawPath}`, 400);
		}
		if (!/^[a-zA-Z0-9._-]+$/.test(seg)) {
			throw new BizError(`文件名包含非法字符（仅支持字母、数字、._-）: ${rawPath}`, 400);
		}
	}
	const ext = getExtLower(normalized);
	if (!EXT_MIME_MAP[ext]) {
		throw new BizError(`不支持的文件类型 (${ext || '无后缀'}): ${normalized}`, 400);
	}
	return {
		path: normalized,
		ext,
		contentType: EXT_MIME_MAP[ext]
	};
}

function sanitizeVariablesMap(raw) {
	const out = {};
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
		return out;
	}
	let count = 0;
	for (const [k, v] of Object.entries(raw)) {
		if (count >= 200) break;
		if (!CSS_VAR_KEY_REGEX.test(k)) continue;
		const val = String(v ?? '').trim();
		if (!val || val.length > 256) continue;
		const lower = val.toLowerCase();
		if (lower.includes('</style') || lower.includes('@import') || lower.includes('javascript:') || lower.includes('expression(')) {
			continue;
		}
		out[k] = val;
		count++;
	}
	return out;
}

function validateManifest(manifest) {
	if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
		throw new BizError('theme.json 格式无效', 400);
	}

	const id = String(manifest.id || '').trim().toLowerCase();
	if (!THEME_ID_REGEX.test(id) || RESERVED_THEME_IDS.has(id)) {
		throw new BizError('theme.json 中 id 无效（需为 2-48 位小写字母、数字或连字符，且不能为保留字）', 400);
	}

	const name = String(manifest.name || '').trim().slice(0, 64);
	if (!name) {
		throw new BizError('theme.json 缺少 name 字段', 400);
	}

	const version = String(manifest.version || '1.0.0').trim().slice(0, 32);
	const specVersion = Number(manifest.specVersion ?? 1);
	if (specVersion !== 1) {
		throw new BizError(`不支持的主题协议版本 specVersion=${specVersion}（当前仅支持 1）`, 400);
	}

	const author = String(manifest.author || '').trim().slice(0, 64);
	const description = String(manifest.description || '').trim().slice(0, 300);

	let entry = '';
	if (manifest.entry) {
		const info = sanitizeRelPath(String(manifest.entry));
		if (info.ext !== '.js' && info.ext !== '.mjs') {
			throw new BizError('theme.json 中 entry 必须是 .js 或 .mjs 文件', 400);
		}
		entry = info.path;
	}

	let preview = '';
	if (manifest.preview) {
		const info = sanitizeRelPath(String(manifest.preview));
		if (!['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(info.ext)) {
			throw new BizError('theme.json 中 preview 必须是图片文件', 400);
		}
		preview = info.path;
	}

	const styles = [];
	if (Array.isArray(manifest.styles)) {
		for (const item of manifest.styles.slice(0, 12)) {
			const info = sanitizeRelPath(String(item));
			if (info.ext !== '.css') {
				throw new BizError(`theme.json styles 中仅允许 .css 文件: ${item}`, 400);
			}
			if (!styles.includes(info.path)) {
				styles.push(info.path);
			}
		}
	}

	const variables = {
		light: sanitizeVariablesMap(manifest.variables?.light),
		dark: sanitizeVariablesMap(manifest.variables?.dark)
	};

	const slots = [];
	if (Array.isArray(manifest.slots)) {
		for (const s of manifest.slots) {
			const key = String(s || '').trim();
			if (ALLOWED_SLOTS.has(key) && !slots.includes(key)) {
				slots.push(key);
			}
		}
	}

	const widgets = [];
	if (Array.isArray(manifest.widgets)) {
		for (const w of manifest.widgets) {
			const key = String(w || '').trim();
			if (ALLOWED_WIDGETS.has(key) && !widgets.includes(key)) {
				widgets.push(key);
			}
		}
	}

	const hasAnyContent = Boolean(
		entry ||
		styles.length > 0 ||
		Object.keys(variables.light).length > 0 ||
		Object.keys(variables.dark).length > 0
	);
	if (!hasAnyContent) {
		throw new BizError('主题包至少需要包含 entry、styles 或 variables 之一', 400);
	}

	return {
		id,
		name,
		version,
		specVersion,
		author,
		description,
		entry,
		preview,
		styles,
		variables,
		slots,
		widgets
	};
}

const themeService = {

	isUploadAllowed(c) {
		const flag = c.env?.allow_custom_theme;
		if (flag === false || String(flag || '').toLowerCase() === 'false') {
			return false;
		}
		return true;
	},

	assertUploadAllowed(c) {
		if (!this.isUploadAllowed(c)) {
			throw new BizError('管理员已通过环境变量禁用了自定义主题上传 (allow_custom_theme=false)', 403);
		}
	},

	async list(c) {
		const settingRow = await settingService.query(c);
		const themeConfig = settingService.normalizeThemeConfig(settingRow.themeConfig);
		const storageType = await r2Service.storageType(c);
		return {
			...themeConfig,
			storageType,
			allowUpload: this.isUploadAllowed(c),
			limits: {
				maxThemes: MAX_THEMES,
				maxFiles: MAX_FILES_PER_THEME,
				maxFileSize: MAX_SINGLE_FILE_BYTES,
				maxTotalSize: storageType === 'KV' ? MAX_TOTAL_BYTES_KV : MAX_TOTAL_BYTES_OSS
			}
		};
	},

	async uploadInit(c, params) {
		this.assertUploadAllowed(c);

		const manifest = validateManifest(params?.manifest);
		const filesMeta = Array.isArray(params?.files) ? params.files : [];

		if (filesMeta.length === 0) {
			throw new BizError('主题包文件列表不能为空', 400);
		}
		if (filesMeta.length > MAX_FILES_PER_THEME) {
			throw new BizError(`主题包文件数量超出限制（最多 ${MAX_FILES_PER_THEME} 个）`, 400);
		}

		const storageType = await r2Service.storageType(c);
		const maxTotalSize = storageType === 'KV' ? MAX_TOTAL_BYTES_KV : MAX_TOTAL_BYTES_OSS;

		const settingRow = await settingService.query(c);
		const currentConfig = settingService.normalizeThemeConfig(settingRow.themeConfig);
		const exists = currentConfig.themes.some(item => item.id === manifest.id);
		if (!exists && currentConfig.themes.length >= MAX_THEMES) {
			throw new BizError(`最多只能安装 ${MAX_THEMES} 套自定义主题，请先删除不需要的主题`, 400);
		}

		let totalSize = 0;
		const expectedFiles = {};
		for (const item of filesMeta) {
			const info = sanitizeRelPath(item?.path);
			const size = Number(item?.size || 0);
			if (!Number.isFinite(size) || size < 0 || size > MAX_SINGLE_FILE_BYTES) {
				throw new BizError(`文件 ${info.path} 体积超出单文件限制（最大 2MB）`, 400);
			}
			totalSize += size;
			expectedFiles[info.path] = {
				size,
				contentType: info.contentType,
				uploaded: false
			};
		}

		if (totalSize > maxTotalSize) {
			const limitMb = Math.round(maxTotalSize / (1024 * 1024));
			throw new BizError(`主题包总大小超出当前存储(${storageType})上限（最大 ${limitMb}MB）`, 400);
		}

		// Ensure manifest-referenced files exist in the file list
		const requiredPaths = [];
		if (manifest.entry) requiredPaths.push(manifest.entry);
		if (manifest.preview) requiredPaths.push(manifest.preview);
		for (const s of manifest.styles) requiredPaths.push(s);
		for (const reqPath of requiredPaths) {
			if (!expectedFiles[reqPath]) {
				throw new BizError(`theme.json 中引用的文件缺失: ${reqPath}`, 400);
			}
		}

		const sessionId = randomHex(16);
		const revision = randomHex(6);
		const prefix = `${constant.THEME_PREFIX}${manifest.id}/${revision}/`;

		const session = {
			sessionId,
			revision,
			prefix,
			manifest,
			expectedFiles,
			uploadedFiles: [],
			totalSize,
			createdAt: new Date().toISOString()
		};

		await c.env.kv.put(KvConst.THEME_UPLOAD_SESSION + sessionId, JSON.stringify(session), {
			expirationTtl: UPLOAD_SESSION_TTL
		});

		return {
			sessionId,
			revision,
			prefix,
			storageType
		};
	},

	async uploadFile(c) {
		this.assertUploadAllowed(c);

		const formData = await c.req.formData();
		const sessionId = String(formData.get('sessionId') || '').trim();
		const rawPath = String(formData.get('path') || '').trim();
		const file = formData.get('file');

		if (!sessionId || !rawPath || !file || typeof file.arrayBuffer !== 'function') {
			throw new BizError('上传参数缺失', 400);
		}

		const sessionKey = KvConst.THEME_UPLOAD_SESSION + sessionId;
		const session = await c.env.kv.get(sessionKey, { type: 'json' });
		if (!session) {
			throw new BizError('主题上传会话已过期，请重新上传', 400);
		}

		const info = sanitizeRelPath(rawPath);
		const expected = session.expectedFiles?.[info.path];
		if (!expected) {
			throw new BizError(`文件不在已声明的清单中: ${info.path}`, 400);
		}

		const buffer = await file.arrayBuffer();
		if (buffer.byteLength > MAX_SINGLE_FILE_BYTES) {
			throw new BizError(`文件 ${info.path} 超出单文件大小限制`, 400);
		}

		const storageKey = session.prefix + info.path;
		await r2Service.putObj(c, storageKey, buffer, {
			contentType: info.contentType,
			cacheControl: 'public, max-age=31536000, immutable'
		});

		return {
			path: info.path,
			size: buffer.byteLength,
			key: storageKey
		};
	},

	async commit(c, params) {
		this.assertUploadAllowed(c);

		const sessionId = String(params?.sessionId || '').trim();
		const uploadedPaths = Array.isArray(params?.uploadedPaths) ? params.uploadedPaths : [];
		if (!sessionId) {
			throw new BizError('缺少上传会话 ID', 400);
		}

		const sessionKey = KvConst.THEME_UPLOAD_SESSION + sessionId;
		const session = await c.env.kv.get(sessionKey, { type: 'json' });
		if (!session) {
			throw new BizError('主题上传会话已过期，请重新上传', 400);
		}

		const expectedPaths = Object.keys(session.expectedFiles || {});
		const uploadedSet = new Set(uploadedPaths.map(p => sanitizeRelPath(p).path));

		for (const p of expectedPaths) {
			if (!uploadedSet.has(p)) {
				throw new BizError(`主题文件未完整上传，缺少: ${p}`, 400);
			}
		}

		// Verify key files actually exist in storage
		const verifyList = [];
		if (session.manifest.entry) verifyList.push(session.manifest.entry);
		for (const s of session.manifest.styles) verifyList.push(s);
		if (session.manifest.preview) verifyList.push(session.manifest.preview);
		for (const rel of verifyList) {
			const resp = await r2Service.toObjResp(c, session.prefix + rel);
			if (!resp) {
				throw new BizError(`主题核心文件校验失败，存储中未找到: ${rel}`, 400);
			}
		}

		const settingRow = await settingService.query(c);
		const themeConfig = settingService.normalizeThemeConfig(settingRow.themeConfig);

		const prevTheme = themeConfig.themes.find(t => t.id === session.manifest.id);
		const newEntry = {
			...session.manifest,
			revision: session.revision,
			prefix: session.prefix,
			files: expectedPaths,
			totalSize: session.totalSize,
			uploadedAt: new Date().toISOString()
		};

		const nextThemes = themeConfig.themes.filter(t => t.id !== newEntry.id);
		nextThemes.unshift(newEntry);

		const saved = await settingService.setThemeConfig(c, {
			...themeConfig,
			themes: nextThemes
		});

		// Clean up upload session and previous revision files
		await c.env.kv.delete(sessionKey);
		if (prevTheme && prevTheme.prefix && prevTheme.prefix !== newEntry.prefix && Array.isArray(prevTheme.files)) {
			const oldKeys = prevTheme.files.map(f => prevTheme.prefix + f);
			await Promise.allSettled(oldKeys.map(k => r2Service.delete(c, k)));
		}

		return {
			theme: newEntry,
			themeConfig: saved
		};
	},

	async abort(c, params) {
		const sessionId = String(params?.sessionId || '').trim();
		if (!sessionId) return;
		const sessionKey = KvConst.THEME_UPLOAD_SESSION + sessionId;
		const session = await c.env.kv.get(sessionKey, { type: 'json' });
		if (!session) return;

		const paths = Object.keys(session.expectedFiles || {});
		await Promise.allSettled(paths.map(p => r2Service.delete(c, session.prefix + p)));
		await c.env.kv.delete(sessionKey);
	},

	async activate(c, params) {
		const themeId = String(params?.themeId || '').trim();
		const settingRow = await settingService.query(c);
		const themeConfig = settingService.normalizeThemeConfig(settingRow.themeConfig);

		if (themeId && !themeConfig.themes.some(t => t.id === themeId)) {
			throw new BizError('指定的主题不存在', 404);
		}

		return await settingService.setThemeConfig(c, {
			...themeConfig,
			activeThemeId: themeId
		});
	},

	async setPolicy(c, params) {
		const settingRow = await settingService.query(c);
		const themeConfig = settingService.normalizeThemeConfig(settingRow.themeConfig);
		const allowUserSwitch = params?.allowUserSwitch !== false;
		return await settingService.setThemeConfig(c, {
			...themeConfig,
			allowUserSwitch
		});
	},

	async remove(c, params) {
		const themeId = String(params?.themeId || '').trim();
		if (!themeId) {
			throw new BizError('主题 ID 不能为空', 400);
		}

		const settingRow = await settingService.query(c);
		const themeConfig = settingService.normalizeThemeConfig(settingRow.themeConfig);
		const target = themeConfig.themes.find(t => t.id === themeId);
		if (!target) {
			throw new BizError('指定的主题不存在', 404);
		}

		const nextThemes = themeConfig.themes.filter(t => t.id !== themeId);
		const nextActive = themeConfig.activeThemeId === themeId ? '' : themeConfig.activeThemeId;

		const saved = await settingService.setThemeConfig(c, {
			...themeConfig,
			activeThemeId: nextActive,
			themes: nextThemes
		});

		if (target.prefix && Array.isArray(target.files)) {
			const keys = target.files.map(f => target.prefix + f);
			await Promise.allSettled(keys.map(k => r2Service.delete(c, k)));
		}

		return saved;
	}
};

export default themeService;
