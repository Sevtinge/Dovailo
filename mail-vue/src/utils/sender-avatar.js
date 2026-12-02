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

// 12 harmonious palettes tuned for Light & Dark mode readability (Gmail / Apple Mail inspired)
const AVATAR_PALETTES = [
    { lightBg: '#DBEAFE', lightText: '#1D4ED8', darkBg: 'rgba(59, 130, 246, 0.24)', darkText: '#93C5FD' },
    { lightBg: '#E0E7FF', lightText: '#4338CA', darkBg: 'rgba(99, 102, 241, 0.26)', darkText: '#A5B4FC' },
    { lightBg: '#F3E8FF', lightText: '#7E22CE', darkBg: 'rgba(168, 85, 247, 0.24)', darkText: '#D8B4FE' },
    { lightBg: '#FCE7F3', lightText: '#BE185D', darkBg: 'rgba(236, 72, 153, 0.24)', darkText: '#F9A8D4' },
    { lightBg: '#FEE2E2', lightText: '#B91C1C', darkBg: 'rgba(239, 68, 68, 0.24)', darkText: '#FCA5A5' },
    { lightBg: '#FFEDD5', lightText: '#C2410C', darkBg: 'rgba(249, 115, 22, 0.24)', darkText: '#FDBA74' },
    { lightBg: '#FEF3C7', lightText: '#B45309', darkBg: 'rgba(245, 158, 11, 0.24)', darkText: '#FCD34D' },
    { lightBg: '#DCFCE7', lightText: '#15803D', darkBg: 'rgba(34, 197, 94, 0.22)', darkText: '#86EFAC' },
    { lightBg: '#D1FAE5', lightText: '#047857', darkBg: 'rgba(16, 185, 129, 0.22)', darkText: '#6EE7B7' },
    { lightBg: '#CCFBF1', lightText: '#0F766E', darkBg: 'rgba(20, 184, 166, 0.22)', darkText: '#5EEAD4' },
    { lightBg: '#E0F2FE', lightText: '#0369A1', darkBg: 'rgba(14, 165, 233, 0.24)', darkText: '#7DD3FC' },
    { lightBg: '#F1F5F9', lightText: '#334155', darkBg: 'rgba(148, 163, 184, 0.22)', darkText: '#CBD5E1' }
];

const failedDomains = new Set();
const loadedDomains = new Set();

export function getBrandDomain(email) {
    const raw = String(email || '').trim().toLowerCase();
    const at = raw.lastIndexOf('@');
    if (at === -1) return null;
    const host = raw.slice(at + 1).replace(/[>\s]+$/g, '').replace(/\.$/, '');
    if (!host || host.length > 120 || !DOMAIN_REGEX.test(host)) return null;

    const parts = host.split('.');
    const tld = parts[parts.length - 1];
    if (BLOCKED_TLDS.has(tld) || /^\d+$/.test(tld)) return null;

    let root = host;
    if (parts.length > 2) {
        const lastTwo = parts.slice(-2).join('.');
        if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
            root = parts.slice(-3).join('.');
        } else {
            root = lastTwo;
        }
    }

    if (PERSONAL_OR_RESERVED_DOMAINS.has(host) || PERSONAL_OR_RESERVED_DOMAINS.has(root)) {
        return null;
    }

    return root;
}

export function getBrandAvatarUrl(email) {
    const domain = getBrandDomain(email);
    if (!domain || failedDomains.has(domain)) return '';
    const base = (import.meta.env.VITE_BASE_URL || '/api').replace(/\/$/, '');
    return `${base}/avatar?domain=${encodeURIComponent(domain)}&v=2`;
}

export function markAvatarDomainFailed(domain) {
    if (domain) failedDomains.add(domain);
}

export function markAvatarDomainLoaded(domain) {
    if (domain) loadedDomains.add(domain);
}

export function isAvatarDomainLoaded(domain) {
    return Boolean(domain && loadedDomains.has(domain));
}

export function getSenderInitial(name, email) {
    const candidates = [String(name || '').trim(), String(email || '').split('@')[0]?.trim() || ''];
    for (const raw of candidates) {
        if (!raw) continue;
        // Strip leading quotes, brackets, punctuation
        const cleaned = raw.replace(/^["'`(<[\s]+/, '');
        if (!cleaned) continue;
        const match = cleaned.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}A-Za-z0-9]/u);
        if (match) {
            return match[0].toUpperCase();
        }
        return Array.from(cleaned)[0].toUpperCase();
    }
    return '?';
}

export function getAvatarPalette(email, name) {
    const seed = String(email || name || 'dovailo').trim().toLowerCase();
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
        hash ^= seed.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const index = Math.abs(hash) % AVATAR_PALETTES.length;
    return AVATAR_PALETTES[index];
}
