const MAX_RAW_HEADERS_BYTES = 32 * 1024;

function encodeMimeWord(value = '') {
	const text = String(value).replace(/[\r\n]+/g, ' ');
	if (!text || /^[\x20-\x7E]*$/.test(text)) {
		return text;
	}
	const bytes = new TextEncoder().encode(text);
	let binary = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return `=?UTF-8?B?${btoa(binary)}?=`;
}

function formatMailbox(address, name) {
	if (!address) return '';
	if (!name || name === address) return address;
	const encoded = encodeMimeWord(name);
	if (encoded.startsWith('=?')) {
		return `${encoded} <${address}>`;
	}
	if (/[()<>[\]:;@\\,"]/.test(name)) {
		return `"${name.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}" <${address}>`;
	}
	return `${encoded} <${address}>`;
}

function formatAddressList(raw) {
	let list = raw;
	if (typeof raw === 'string') {
		try {
			list = JSON.parse(raw);
		} catch {
			list = raw ? [raw] : [];
		}
	}
	if (!Array.isArray(list)) return [];
	return list
		.map(item => {
			if (typeof item === 'string') return item.trim();
			return formatMailbox(item?.address || item?.email, item?.name);
		})
		.filter(Boolean);
}

function toBase64Body(content) {
	const bytes = typeof content === 'string'
		? new TextEncoder().encode(content)
		: (content instanceof Uint8Array ? content : new Uint8Array(content));
	let binary = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return btoa(binary).replace(/.{1,76}/g, '$&\r\n').replace(/\r\n$/, '');
}

function filenameParam(filename = 'attachment') {
	const clean = String(filename || 'attachment').replace(/[\r\n]/g, ' ');
	if (/^[\x20-\x7E]*$/.test(clean) && !/["\\]/.test(clean)) {
		return `filename="${clean}"`;
	}
	return `filename*=UTF-8''${encodeURIComponent(clean)}`;
}

function normalizeCrlf(str = '') {
	return String(str).replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n/g, '\r\n');
}

function formatRfc2822Date(createTime) {
	if (!createTime) return new Date().toUTCString();
	const normalized = String(createTime).includes('T')
		? String(createTime)
		: String(createTime).replace(' ', 'T') + 'Z';
	const d = new Date(normalized);
	return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

/**
 * Extract the raw RFC 5322 header block from raw MIME bytes (before first empty line).
 */
export function extractRawHeaders(rawBuffer, maxBytes = MAX_RAW_HEADERS_BYTES) {
	if (!rawBuffer) return '';
	const bytes = rawBuffer instanceof Uint8Array ? rawBuffer : new Uint8Array(rawBuffer);
	const scanLimit = Math.min(bytes.length, maxBytes);
	let endIdx = -1;

	for (let i = 0; i < scanLimit; i++) {
		// \r\n\r\n
		if (
			i + 3 < scanLimit &&
			bytes[i] === 0x0d &&
			bytes[i + 1] === 0x0a &&
			bytes[i + 2] === 0x0d &&
			bytes[i + 3] === 0x0a
		) {
			endIdx = i;
			break;
		}
		// \n\n
		if (i + 1 < scanLimit && bytes[i] === 0x0a && bytes[i + 1] === 0x0a) {
			endIdx = i;
			break;
		}
	}

	const sliceEnd = endIdx !== -1 ? endIdx : scanLimit;
	const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, sliceEnd));
	return normalizeCrlf(decoded).trim();
}

/**
 * Unfold RFC 5322 headers into [{ name, lowerName, value, raw }]
 */
function parseHeaderLines(rawHeaders = '') {
	if (!rawHeaders) return [];
	const lines = normalizeCrlf(rawHeaders).split('\r\n');
	const entries = [];
	for (const line of lines) {
		if (!line) continue;
		if ((line.startsWith(' ') || line.startsWith('\t')) && entries.length > 0) {
			const prev = entries[entries.length - 1];
			prev.raw += '\r\n' + line;
			prev.value += ' ' + line.trim();
		} else {
			const colon = line.indexOf(':');
			if (colon > 0) {
				const name = line.slice(0, colon).trim();
				const value = line.slice(colon + 1).trim();
				entries.push({ name, lowerName: name.toLowerCase(), value, raw: line });
			}
		}
	}
	return entries;
}

/**
 * Extract SPF / DKIM / DMARC statuses from Authentication-Results & Received-SPF headers.
 */
export function parseAuthResults(rawHeaders = '') {
	const result = {
		spf: null,
		dkim: null,
		dmarc: null
	};
	if (!rawHeaders) return result;

	const entries = parseHeaderLines(rawHeaders);
	for (const h of entries) {
		if (h.lowerName === 'authentication-results' || h.lowerName === 'arc-authentication-results') {
			if (!result.spf) {
				const m = h.value.match(/\bspf=([a-z]+)/i);
				if (m) result.spf = m[1].toLowerCase();
			}
			if (!result.dkim) {
				const m = h.value.match(/\bdkim=([a-z]+)/i);
				if (m) result.dkim = m[1].toLowerCase();
			}
			if (!result.dmarc) {
				const m = h.value.match(/\bdmarc=([a-z]+)/i);
				if (m) result.dmarc = m[1].toLowerCase();
			}
		} else if (h.lowerName === 'received-spf' && !result.spf) {
			const m = h.value.match(/^(pass|fail|softfail|neutral|none|temperror|permerror)\b/i);
			if (m) result.spf = m[1].toLowerCase();
		}
	}

	return result;
}

function buildSynthesizedHeaders(emailRow) {
	const headers = [];
	const from = formatMailbox(emailRow.sendEmail, emailRow.name);
	if (from) headers.push(`From: ${from}`);

	const toList = formatAddressList(emailRow.recipient);
	if (toList.length > 0) {
		headers.push(`To: ${toList.join(', ')}`);
	} else if (emailRow.toEmail) {
		headers.push(`To: ${formatMailbox(emailRow.toEmail, emailRow.toName)}`);
	}

	const ccList = formatAddressList(emailRow.cc);
	if (ccList.length > 0) headers.push(`Cc: ${ccList.join(', ')}`);

	const bccList = formatAddressList(emailRow.bcc);
	if (bccList.length > 0) headers.push(`Bcc: ${bccList.join(', ')}`);

	headers.push(`Date: ${formatRfc2822Date(emailRow.createTime)}`);
	headers.push(`Subject: ${encodeMimeWord(emailRow.subject || '')}`);

	if (emailRow.messageId) {
		const mid = emailRow.messageId.startsWith('<') ? emailRow.messageId : `<${emailRow.messageId}>`;
		headers.push(`Message-ID: ${mid}`);
	}
	if (emailRow.inReplyTo) {
		headers.push(`In-Reply-To: ${emailRow.inReplyTo}`);
	}
	if (emailRow.relation) {
		headers.push(`References: ${emailRow.relation}`);
	}

	return headers;
}

function mergeWithOriginalHeaders(rawHeaders, emailRow) {
	const entries = parseHeaderLines(rawHeaders);
	if (!entries.length) {
		return buildSynthesizedHeaders(emailRow);
	}
	// Strip body framing headers because the body is reconstructed cleanly from stored text/html/attachments
	const skip = new Set(['content-type', 'content-transfer-encoding', 'mime-version']);
	return entries.filter(e => !skip.has(e.lowerName)).map(e => e.raw);
}

/**
 * Build a standards-compliant RFC 5322 .eml message string.
 * attachments: [{ filename, mimeType, contentId, disposition, bytes: Uint8Array }]
 */
export function buildEml(emailRow, attachments = []) {
	const hasOriginal = Boolean(emailRow.rawHeaders && emailRow.rawHeaders !== 'raw_headers');
	const headers = hasOriginal
		? mergeWithOriginalHeaders(emailRow.rawHeaders, emailRow)
		: buildSynthesizedHeaders(emailRow);

	headers.push('MIME-Version: 1.0');

	const plainText = emailRow.text || '';
	const htmlBody = emailRow.content || '';
	const hasText = Boolean(plainText);
	const hasHtml = Boolean(htmlBody);
	const validAttachments = (attachments || []).filter(a => a && a.bytes);

	let bodyContentType = '';
	let bodyPayload = '';

	if (hasText && hasHtml) {
		const altBoundary = `----=_Part_Alt_${emailRow.emailId}_${Date.now().toString(36)}`;
		bodyContentType = `multipart/alternative; boundary="${altBoundary}"`;
		bodyPayload = [
			`--${altBoundary}`,
			'Content-Type: text/plain; charset=UTF-8',
			'Content-Transfer-Encoding: 8bit',
			'',
			normalizeCrlf(plainText),
			`--${altBoundary}`,
			'Content-Type: text/html; charset=UTF-8',
			'Content-Transfer-Encoding: 8bit',
			'',
			normalizeCrlf(htmlBody),
			`--${altBoundary}--`,
			''
		].join('\r\n');
	} else if (hasHtml) {
		bodyContentType = 'text/html; charset=UTF-8';
		bodyPayload = normalizeCrlf(htmlBody);
	} else {
		bodyContentType = 'text/plain; charset=UTF-8';
		bodyPayload = normalizeCrlf(plainText);
	}

	if (validAttachments.length === 0) {
		headers.push(`Content-Type: ${bodyContentType}`);
		if (!bodyContentType.startsWith('multipart/')) {
			headers.push('Content-Transfer-Encoding: 8bit');
		}
		return `${headers.join('\r\n')}\r\n\r\n${bodyPayload}`;
	}

	const mixBoundary = `----=_Part_Mix_${emailRow.emailId}_${Date.now().toString(36)}`;
	headers.push(`Content-Type: multipart/mixed; boundary="${mixBoundary}"`);

	const parts = [
		`--${mixBoundary}`,
		`Content-Type: ${bodyContentType}`,
		...(!bodyContentType.startsWith('multipart/') ? ['Content-Transfer-Encoding: 8bit'] : []),
		'',
		bodyPayload.replace(/\r\n$/, '')
	];

	for (const att of validAttachments) {
		const disp = att.contentId ? 'inline' : 'attachment';
		const partHeaders = [
			`Content-Type: ${att.mimeType || 'application/octet-stream'}; ${filenameParam(att.filename)}`,
			'Content-Transfer-Encoding: base64',
			`Content-Disposition: ${disp}; ${filenameParam(att.filename)}`
		];
		if (att.contentId) {
			const cid = String(att.contentId).replace(/^<|>$/g, '');
			partHeaders.push(`Content-ID: <${cid}>`);
		}
		parts.push(`--${mixBoundary}`, ...partHeaders, '', toBase64Body(att.bytes));
	}

	parts.push(`--${mixBoundary}--`, '');
	return `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}`;
}

export function buildEmlFilename(emailRow) {
	const rawSubject = String(emailRow?.subject || '')
		.replace(/[\\/:*?"<>|\r\n]+/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, 60);
	const base = rawSubject || `email-${emailRow?.emailId || 'message'}`;
	return `${base}.eml`;
}

export default {
	extractRawHeaders,
	parseAuthResults,
	buildEml,
	buildEmlFilename
};
