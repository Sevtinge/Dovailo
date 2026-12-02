const NAMED_ENTITIES = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' ',
	ensp: ' ',
	emsp: ' ',
	thinsp: ' ',
	ndash: '–',
	mdash: '—',
	hellip: '…',
	copy: '©',
	reg: '®',
	trade: '™',
	bull: '•',
	middot: '·',
	lsquo: '‘',
	rsquo: '’',
	ldquo: '“',
	rdquo: '”',
	laquo: '«',
	raquo: '»',
	euro: '€',
	pound: '£',
	yen: '¥',
	// Invisible email preheader padding entities -> strip
	zwnj: '',
	zwj: '',
	shy: '',
	lrm: '',
	rlm: ''
};

const SKIP_TAGS = new Set(['script', 'style', 'title', 'head', 'noscript', 'template', 'svg']);
const BLOCK_TAGS = new Set([
	'br', 'p', 'div', 'li', 'tr', 'td', 'th',
	'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
	'blockquote', 'section', 'article', 'header', 'footer',
	'table', 'ul', 'ol', 'pre', 'hr', 'dd', 'dt'
]);

const INVISIBLE_CHAR_REGEX = /[\u00AD\u034F\u061C\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

function isInvisibleCode(code) {
	return (
		code === 0x00ad ||
		code === 0x034f ||
		code === 0x061c ||
		code === 0xfeff ||
		(code >= 0x200b && code <= 0x200f) ||
		(code >= 0x202a && code <= 0x202e) ||
		(code >= 0x2060 && code <= 0x206f)
	);
}

function isSpaceCode(code) {
	return (
		code === 0x20 ||
		code === 0x09 ||
		code === 0x0a ||
		code === 0x0d ||
		code === 0x0c ||
		code === 0x0b ||
		code === 0x00a0 ||
		code === 0x1680 ||
		(code >= 0x2000 && code <= 0x200a) ||
		code === 0x2028 ||
		code === 0x2029 ||
		code === 0x202f ||
		code === 0x205f ||
		code === 0x3000
	);
}

function isTagNameStart(code) {
	return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isTagNameChar(code) {
	return (
		(code >= 65 && code <= 90) ||
		(code >= 97 && code <= 122) ||
		(code >= 48 && code <= 57) ||
		code === 45 ||
		code === 58
	);
}

function decodeEntityAt(str, start) {
	const semi = str.indexOf(';', start + 1);
	if (semi === -1 || semi - start > 12) {
		return null;
	}
	const body = str.slice(start + 1, semi);
	if (!body) return null;

	if (body.charCodeAt(0) === 35 /* # */) {
		const isHex = body.charCodeAt(1) === 120 || body.charCodeAt(1) === 88;
		const numStr = isHex ? body.slice(2) : body.slice(1);
		if (!numStr || (isHex ? !/^[\da-fA-F]+$/.test(numStr) : !/^\d+$/.test(numStr))) {
			return null;
		}
		const cp = Number.parseInt(numStr, isHex ? 16 : 10);
		if (!Number.isFinite(cp) || cp < 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
			return null;
		}
		return { text: String.fromCodePoint(cp), end: semi };
	}

	const mapped = NAMED_ENTITIES[body.toLowerCase()];
	if (mapped === undefined) return null;
	return { text: mapped, end: semi };
}

function findTagClose(str, from, len) {
	const limit = Math.min(len, from + 4096);
	let quote = 0;
	for (let i = from; i < limit; i++) {
		const c = str.charCodeAt(i);
		if (quote) {
			if (c === quote) quote = 0;
		} else if (c === 34 /* " */ || c === 39 /* ' */) {
			quote = c;
		} else if (c === 62 /* > */) {
			return i;
		}
	}
	// Fallback if an attribute quote was unclosed in malformed HTML
	const fallback = str.indexOf('>', from);
	return fallback === -1 ? len - 1 : fallback;
}

function findClosingTagEnd(str, tagName, from, len) {
	const nameLen = tagName.length;
	let pos = from;
	while (pos < len) {
		const idx = str.indexOf('</', pos);
		if (idx === -1) return -1;
		const afterIdx = idx + 2 + nameLen;
		if (afterIdx > len) return -1;

		let matched = true;
		for (let k = 0; k < nameLen; k++) {
			const c = str.charCodeAt(idx + 2 + k);
			const lower = c >= 65 && c <= 90 ? c + 32 : c;
			if (lower !== tagName.charCodeAt(k)) {
				matched = false;
				break;
			}
		}

		if (matched) {
			if (afterIdx === len) return len - 1;
			const nextCode = str.charCodeAt(afterIdx);
			if (nextCode === 62 /* > */) return afterIdx;
			if (isSpaceCode(nextCode) || nextCode === 47 /* / */) {
				const close = str.indexOf('>', afterIdx);
				return close === -1 ? len - 1 : close;
			}
		}
		pos = idx + 2;
	}
	return -1;
}

/**
 * Single-pass zero-DOM HTML -> plain text extractor with early exit.
 * - preserveNewlines = false: single-line summary mode (for listText / snippets)
 * - preserveNewlines = true: multi-line mode (for AI summary/translation/code extraction)
 */
function scanHtmlToText(content, maxLen, preserveNewlines) {
	if (!content) return '';
	const str = String(content);
	const len = str.length;
	const out = [];
	let outLen = 0;
	let pendingSpace = false;
	let pendingNewlines = 0;

	const pushCleanChar = (ch) => {
		const code = ch.charCodeAt(0);
		if (isInvisibleCode(code)) return;
		if (isSpaceCode(code)) {
			if (outLen > 0) {
				if (preserveNewlines && (code === 0x0a || code === 0x0d)) {
					if (pendingNewlines < 2) pendingNewlines++;
				} else {
					pendingSpace = true;
				}
			}
			return;
		}
		if (outLen > 0) {
			if (preserveNewlines && pendingNewlines > 0) {
				const nl = pendingNewlines >= 2 ? '\n\n' : '\n';
				out.push(nl);
				outLen += nl.length;
			} else if (pendingSpace) {
				out.push(' ');
				outLen += 1;
			}
		}
		pendingSpace = false;
		pendingNewlines = 0;
		out.push(ch);
		outLen += ch.length;
	};

	const pushSeparator = (isBlock) => {
		if (outLen === 0) return;
		if (preserveNewlines && isBlock) {
			if (pendingNewlines < 2) pendingNewlines++;
		} else {
			pendingSpace = true;
		}
	};

	let i = 0;
	while (i < len && outLen < maxLen) {
		const code = str.charCodeAt(i);

		if (code === 60 /* < */) {
			const next = i + 1 < len ? str.charCodeAt(i + 1) : 0;

			// HTML comment: <!-- ... -->
			if (next === 33 /* ! */ && str.charCodeAt(i + 2) === 45 && str.charCodeAt(i + 3) === 45) {
				const endComment = str.indexOf('-->', i + 4);
				if (endComment === -1) break;
				i = endComment + 3;
				pushSeparator(false);
				continue;
			}

			// DOCTYPE / CDATA / processing instruction: <! ... > or <? ... >
			if (next === 33 /* ! */ || next === 63 /* ? */) {
				const endDecl = str.indexOf('>', i + 2);
				if (endDecl === -1) break;
				i = endDecl + 1;
				continue;
			}

			// Opening or closing tag: <tag ...> or </tag>
			const isClosing = next === 47 /* / */;
			const nameStart = isClosing ? i + 2 : i + 1;
			if (nameStart < len && isTagNameStart(str.charCodeAt(nameStart))) {
				let nameEnd = nameStart + 1;
				while (nameEnd < len && isTagNameChar(str.charCodeAt(nameEnd))) {
					nameEnd++;
				}
				const tagName = str.slice(nameStart, nameEnd).toLowerCase();
				const tagClose = findTagClose(str, nameEnd, len);
				const isSelfClosing = tagClose > nameEnd && str.charCodeAt(tagClose - 1) === 47 /* / */;

				if (!isClosing && !isSelfClosing && SKIP_TAGS.has(tagName)) {
					const skipEnd = findClosingTagEnd(str, tagName, tagClose + 1, len);
					if (skipEnd !== -1) {
						i = skipEnd + 1;
						pushSeparator(false);
						continue;
					}
					// Malformed unclosed <script>/<style>: stop scanning; unclosed <head>: just skip open tag
					if (tagName === 'script' || tagName === 'style') {
						break;
					}
				}

				if (BLOCK_TAGS.has(tagName)) {
					pushSeparator(true);
				}
				i = tagClose + 1;
				continue;
			}
		}

		// HTML entity: &...;
		if (code === 38 /* & */) {
			const decoded = decodeEntityAt(str, i);
			if (decoded) {
				for (const ch of decoded.text) {
					if (outLen >= maxLen) break;
					pushCleanChar(ch);
				}
				i = decoded.end + 1;
				continue;
			}
		}

		// Fast path: handle surrogate pairs cleanly
		if (code >= 0xd800 && code <= 0xdbff && i + 1 < len) {
			pushCleanChar(str.slice(i, i + 2));
			i += 2;
		} else {
			pushCleanChar(str[i]);
			i += 1;
		}
	}

	const joined = out.join('');
	return joined.length > maxLen ? joined.slice(0, maxLen).trimEnd() : joined;
}

const emailUtils = {

	getDomain(email) {
		if (typeof email !== 'string') return '';
		const parts = email.split('@');
		return parts.length === 2 ? parts[1] : '';
	},

	getName(email) {
		if (typeof email !== 'string') return '';
		const parts = email.trim().split('@');
		return parts.length === 2 ? parts[0] : '';
	},

	getBaseEmail(email) {
		const parts = email.split('@');
		if (parts.length !== 2) return '';
		const localPart = parts[0].split('+')[0];
		return localPart + '@' + parts[1];
	},

	formatText(text) {
		if (!text) return '';
		return String(text)
			.split('\n')
			.map(line => line.replace(INVISIBLE_CHAR_REGEX, '').replace(/\s+/g, ' ').trim())
			.join('\n')
			.replace(/\n{3,}/g, '\n')
			.trim();
	},

	/**
	 * Single-pass plain text summary normalizer with early exit at maxLen.
	 */
	formatListText(text, maxLen = 300) {
		if (!text) return '';
		const str = String(text);
		const len = str.length;
		const out = [];
		let outLen = 0;
		let pendingSpace = false;

		for (let i = 0; i < len && outLen < maxLen; ) {
			const code = str.charCodeAt(i);
			if (isInvisibleCode(code)) {
				i += 1;
				continue;
			}
			if (isSpaceCode(code)) {
				if (outLen > 0) pendingSpace = true;
				i += 1;
				continue;
			}
			if (pendingSpace && outLen > 0) {
				out.push(' ');
				outLen += 1;
				pendingSpace = false;
				if (outLen >= maxLen) break;
			}
			if (code >= 0xd800 && code <= 0xdbff && i + 1 < len) {
				out.push(str.slice(i, i + 2));
				outLen += 2;
				i += 2;
			} else {
				out.push(str[i]);
				outLen += 1;
				i += 1;
			}
		}

		const joined = out.join('');
		return joined.length > maxLen ? joined.slice(0, maxLen).trimEnd() : joined;
	},

	/**
	 * Single-pass zero-DOM HTML -> multi-line plain text (used for AI/MCP full text fallback).
	 */
	htmlToText(content, maxLen = 60000) {
		if (!content) return '';
		try {
			return scanHtmlToText(content, maxLen, true);
		} catch (e) {
			console.error(e);
			return '';
		}
	},

	/**
	 * Single-pass zero-DOM HTML -> single-line summary text with early exit at maxLen.
	 */
	htmlToListText(content, maxLen = 300) {
		if (!content) return '';
		try {
			return scanHtmlToText(content, maxLen, false);
		} catch (e) {
			console.error(e);
			return '';
		}
	}
};

export default emailUtils;
