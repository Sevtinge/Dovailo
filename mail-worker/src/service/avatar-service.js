const MAX_ICON_BYTES = 512 * 1024;
const MIN_ICON_BYTES = 200;
const HIT_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const MISS_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const AVATAR_CACHE_VERSION = '2';

const MULTI_PART_TLDS = new Set([
	'co.uk', 'org.uk', 'ac.uk', 'gov.uk',
	'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn',
	'com.hk', 'com.tw', 'org.tw', 'edu.tw',
	'co.jp', 'ne.jp', 'or.jp', 'go.jp',
	'co.kr', 'or.kr',
	'com.au', 'net.au', 'org.au',
	'com.sg', 'com.my', 'com.br', 'com.mx', 'co.in', 'co.nz', 'co.za'
]);

const PERSONAL_OR_RESERVED_DOMAINS = new Set([
	'gmail.com', 'googlemail.com',
	'qq.com', 'vip.qq.com', 'foxmail.com',
	'163.com', '126.com', 'yeah.net', '188.com',
	'sina.com', 'sina.cn', 'sohu.com', '139.com', '189.cn', 'wo.cn', 'aliyun.com',
	'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
	'icloud.com', 'me.com', 'mac.com',
	'yahoo.com', 'ymail.com', 'rocketmail.com',
	'proton.me', 'protonmail.com', 'pm.me',
	'gmx.com', 'gmx.net', 'web.de',
	'yandex.ru', 'yandex.com', 'mail.ru', 'bk.ru', 'inbox.ru', 'list.ru',
	'aol.com', 'zoho.com', 'fastmail.com', 'hey.com', 'tuta.io', 'tutanota.com',
	'example.com', 'example.org', 'example.net'
]);

const BLOCKED_TLDS = new Set(['local', 'internal', 'lan', 'home', 'arpa', 'test', 'invalid', 'localhost']);
const DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

function toRegistrableDomain(rawDomain) {
	const cleaned = String(rawDomain || '').trim().toLowerCase().replace(/\.$/, '');
	if (!cleaned || cleaned.length > 120 || !DOMAIN_REGEX.test(cleaned)) {
		return null;
	}

	const parts = cleaned.split('.');
	const tld = parts[parts.length - 1];
	if (BLOCKED_TLDS.has(tld) || /^\d+$/.test(tld)) {
		return null;
	}

	let root = cleaned;
	if (parts.length > 2) {
		const lastTwo = parts.slice(-2).join('.');
		if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
			root = parts.slice(-3).join('.');
		} else {
			root = lastTwo;
		}
	}

	if (PERSONAL_OR_RESERVED_DOMAINS.has(cleaned) || PERSONAL_OR_RESERVED_DOMAINS.has(root)) {
		return null;
	}

	return root;
}

function inspectPng(bytes) {
	if (
		bytes.byteLength < 26 ||
		bytes[0] !== 0x89 ||
		bytes[1] !== 0x50 ||
		bytes[2] !== 0x4e ||
		bytes[3] !== 0x47
	) {
		return null;
	}
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const width = view.getUint32(16, false);
	const height = view.getUint32(20, false);
	const colorType = bytes[25];

	let hasAlpha = colorType === 4 || colorType === 6;
	if (!hasAlpha && colorType === 3) {
		// Scan PNG chunks before IDAT for a tRNS transparency chunk
		let offset = 8;
		while (offset + 8 <= bytes.byteLength) {
			const len = view.getUint32(offset, false);
			const c0 = bytes[offset + 4];
			const c1 = bytes[offset + 5];
			const c2 = bytes[offset + 6];
			const c3 = bytes[offset + 7];
			// 'tRNS'
			if (c0 === 0x74 && c1 === 0x52 && c2 === 0x4e && c3 === 0x53) {
				hasAlpha = true;
				break;
			}
			// Stop at 'IDAT' or 'IEND'
			if (
				(c0 === 0x49 && c1 === 0x44 && c2 === 0x41 && c3 === 0x54) ||
				(c0 === 0x49 && c1 === 0x45 && c2 === 0x4e && c3 === 0x44)
			) {
				break;
			}
			offset += 12 + len;
		}
	}

	return { format: 'png', width, height, hasAlpha };
}

function inspectIco(bytes) {
	if (
		bytes.byteLength < 22 ||
		bytes[0] !== 0x00 ||
		bytes[1] !== 0x00 ||
		bytes[2] !== 0x01 ||
		bytes[3] !== 0x00
	) {
		return null;
	}
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const count = Math.min(view.getUint16(4, true), 32);
	let maxSize = 0;
	for (let i = 0; i < count; i++) {
		const entryOffset = 6 + i * 16;
		if (entryOffset + 16 > bytes.byteLength) break;
		const w = bytes[entryOffset] === 0 ? 256 : bytes[entryOffset];
		const h = bytes[entryOffset + 1] === 0 ? 256 : bytes[entryOffset + 1];
		maxSize = Math.max(maxSize, Math.min(w, h));
	}
	return { format: 'ico', width: maxSize || 32, height: maxSize || 32, hasAlpha: true };
}

function inspectWebp(bytes) {
	if (
		bytes.byteLength < 21 ||
		bytes[0] !== 0x52 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x46 ||
		bytes[8] !== 0x57 || bytes[9] !== 0x45 || bytes[10] !== 0x42 || bytes[11] !== 0x50
	) {
		return null;
	}
	// VP8X chunk carries alpha bit at byte 20 (0x10); VP8L is lossless and supports alpha
	const isVp8x = bytes[12] === 0x56 && bytes[13] === 0x50 && bytes[14] === 0x38 && bytes[15] === 0x58;
	const isVp8l = bytes[12] === 0x56 && bytes[13] === 0x50 && bytes[14] === 0x38 && bytes[15] === 0x4c;
	const hasAlpha = (isVp8x && (bytes[20] & 0x10) !== 0) || isVp8l;
	return { format: 'webp', width: 64, height: 64, hasAlpha };
}

function inspectIconMeta(bytes, contentType) {
	const png = inspectPng(bytes);
	if (png) return png;
	const ico = inspectIco(bytes);
	if (ico) return ico;
	const webp = inspectWebp(bytes);
	if (webp) return webp;
	if (
		contentType === 'image/jpeg' ||
		contentType === 'image/jpg' ||
		(bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
	) {
		return { format: 'jpeg', width: 64, height: 64, hasAlpha: false };
	}
	return { format: 'other', width: 32, height: 32, hasAlpha: false };
}

function scoreCandidate(candidate) {
	if (!candidate) return -1;
	const { meta, contentType, bytes } = candidate;
	let score = 0;

	// Strongly prefer icons with alpha transparency (circular / transparent marks) over opaque squares (JPEG/RGB)
	if (meta.hasAlpha) {
		score += 100;
	}

	const dim = Math.min(meta.width || 0, meta.height || 0);
	if (dim >= 96) score += 40;
	else if (dim >= 64) score += 28;
	else if (dim >= 48) score += 20;
	else if (dim >= 32) score += 12;

	// Prefer crisp PNG/WebP when alpha & size tie
	if (meta.format === 'png' || meta.format === 'webp' || contentType === 'image/png') {
		score += 6;
	}

	// Slight bonus for richer multi-size/detail payloads without over-weighting huge JPEGs
	if (meta.hasAlpha && bytes.byteLength >= 1500) {
		score += 4;
	}

	return score;
}

function isAllowedImageContentType(rawType) {
	const ct = String(rawType || '').split(';')[0].trim().toLowerCase();
	if (!ct.startsWith('image/')) return false;
	if (ct === 'image/svg+xml') return false;
	return true;
}

async function fetchCandidate(url, { rejectTinyPng = false } = {}) {
	try {
		const resp = await fetch(url, {
			method: 'GET',
			redirect: 'follow',
			headers: {
				'User-Agent': 'Dovailo-Avatar-Proxy/1.0',
				Accept: 'image/avif,image/webp,image/png,image/x-icon,image/*;q=0.8'
			},
			signal: AbortSignal.timeout(3500)
		});

		if (!resp.ok) return null;

		const contentType = (resp.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
		if (!isAllowedImageContentType(contentType)) return null;

		const declaredLen = Number(resp.headers.get('content-length') || 0);
		if (declaredLen > MAX_ICON_BYTES) return null;

		const buf = await resp.arrayBuffer();
		if (buf.byteLength < MIN_ICON_BYTES || buf.byteLength > MAX_ICON_BYTES) {
			return null;
		}

		const bytes = new Uint8Array(buf);
		const meta = inspectIconMeta(bytes, contentType);
		if (rejectTinyPng && meta.format === 'png' && meta.width <= 16 && meta.height <= 16) {
			// Google's /s2/favicons returns a generic 16x16 globe when no brand icon exists
			return null;
		}

		return {
			bytes,
			contentType,
			meta
		};
	} catch {
		return null;
	}
}

function buildMissResponse() {
	return new Response(null, {
		status: 404,
		headers: {
			'Cache-Control': `public, max-age=${MISS_TTL_SECONDS}`,
			'Access-Control-Allow-Origin': '*',
			'Cross-Origin-Resource-Policy': 'cross-origin'
		}
	});
}

const avatarService = {
	async fetchBrandIcon(c) {
		const rawDomain = c.req.query('domain') || '';
		const domain = toRegistrableDomain(rawDomain);
		if (!domain) {
			return buildMissResponse();
		}

		const edgeCache = typeof caches !== 'undefined' ? caches.default : null;
		const cacheUrl = new URL(c.req.url);
		cacheUrl.search = `?domain=${encodeURIComponent(domain)}&v=${AVATAR_CACHE_VERSION}`;
		const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });

		if (edgeCache) {
			const cached = await edgeCache.match(cacheKey);
			if (cached) {
				return cached;
			}
		}

		// Fetch Google (high-res PNG) and DuckDuckGo (often transparent/circular ICO) in parallel,
		// then pick the highest-scoring candidate (strongly favoring alpha-transparent icons over opaque squares).
		const primaryResults = await Promise.all([
			fetchCandidate(
				`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
				{ rejectTinyPng: true }
			),
			fetchCandidate(
				`https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`,
				{ rejectTinyPng: false }
			)
		]);

		let hit = null;
		let bestScore = -1;
		for (const candidate of primaryResults) {
			const score = scoreCandidate(candidate);
			if (score > bestScore) {
				bestScore = score;
				hit = candidate;
			}
		}

		// Fall back to the domain's apple-touch-icon only if primary sources missed or returned a tiny opaque icon
		if (!hit || (!hit.meta.hasAlpha && Math.min(hit.meta.width, hit.meta.height) < 64)) {
			const touchIcon = await fetchCandidate(`https://${domain}/apple-touch-icon.png`, {
				rejectTinyPng: false
			});
			if (scoreCandidate(touchIcon) > bestScore) {
				hit = touchIcon;
			}
		}

		const response = hit
			? new Response(hit.bytes, {
				status: 200,
				headers: {
					'Content-Type': hit.contentType,
					'Cache-Control': `public, max-age=${HIT_TTL_SECONDS}, stale-while-revalidate=86400`,
					'X-Content-Type-Options': 'nosniff',
					'Access-Control-Allow-Origin': '*',
					'Cross-Origin-Resource-Policy': 'cross-origin'
				}
			})
			: buildMissResponse();

		if (edgeCache) {
			const putPromise = edgeCache.put(cacheKey, response.clone()).catch(() => {});
			if (c.executionCtx?.waitUntil) {
				c.executionCtx.waitUntil(putPromise);
			}
		}

		return response;
	}
};

export default avatarService;
