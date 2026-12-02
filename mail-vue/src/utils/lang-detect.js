const STOP_WORDS = {
    en: new Set([
        'the', 'and', 'for', 'your', 'you', 'with', 'this', 'that', 'from', 'have',
        'are', 'not', 'was', 'will', 'please', 'hello', 'thank', 'thanks', 'account',
        'email', 'click', 'here', 'been', 'has', 'our', 'can', 'more', 'all', 'about'
    ]),
    fr: new Set([
        'bonjour', 'merci', 'pour', 'avec', 'votre', 'vous', 'nous', 'dans', 'les',
        'des', 'une', 'est', 'sur', 'pas', 'plus', 'tout', 'cette', 'compte', 'veuillez',
        'cliquez', 'ici', 'message', 'bienvenue', 'cordialement', 'aux', 'mais'
    ]),
    de: new Set([
        'hallo', 'danke', 'bitte', 'nicht', 'und', 'der', 'die', 'das', 'für', 'mit',
        'ihre', 'ihr', 'sie', 'wir', 'sind', 'haben', 'auf', 'von', 'ein', 'eine',
        'konto', 'klicken', 'nachricht', 'vielen', 'grüße', 'oder', 'auch'
    ]),
    es: new Set([
        'hola', 'gracias', 'para', 'con', 'por', 'que', 'los', 'las', 'una', 'este',
        'esta', 'usted', 'cuenta', 'correo', 'favor', 'hacer', 'clic', 'aquí', 'mensaje',
        'bienvenido', 'saludos', 'como', 'pero', 'más', 'todo', 'del'
    ])
};

function decodeBasicEntities(str) {
    return str
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&#x27;/gi, "'")
        .replace(/&#\d+;|&#x[0-9a-f]+;/gi, ' ');
}

function stripHtml(html) {
    if (!html) return '';
    return decodeBasicEntities(
        String(html)
            .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, ' ')
            .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
            .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
            .replace(/<!--[\s\S]*?-->/g, ' ')
            .replace(/<[^>]+>/g, ' ')
    );
}

function cleanNoise(raw) {
    return String(raw || '')
        .replace(/https?:\/\/\S+/gi, ' ')
        .replace(/www\.\S+/gi, ' ')
        .replace(/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/g, ' ')
        .replace(/\b[0-9a-fA-F]{8,}\b/g, ' ')
        .replace(/\d+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function countMatches(text, regex) {
    const matches = text.match(regex);
    return matches ? matches.length : 0;
}

function detectLatinLanguage(sample) {
    const words = (sample.toLowerCase().match(/\p{Script=Latin}{2,}/gu) || []).slice(0, 400);
    if (words.length < 3) return null;

    const scores = { en: 0, fr: 0, de: 0, es: 0 };
    for (const w of words) {
        if (STOP_WORDS.en.has(w)) scores.en += 1;
        if (STOP_WORDS.fr.has(w)) scores.fr += 1;
        if (STOP_WORDS.de.has(w)) scores.de += 1;
        if (STOP_WORDS.es.has(w)) scores.es += 1;
    }

    // Add light diacritic hints for non-English European languages
    if (/[ßäöü]/i.test(sample)) scores.de += 1.5;
    if (/[ñ¿¡]/i.test(sample)) scores.es += 2;
    if (/[çœàâèêëîïôùû]/i.test(sample)) scores.fr += 1.5;

    let bestLang = 'en';
    let bestScore = scores.en;

    for (const lang of ['fr', 'de', 'es']) {
        if (scores[lang] >= 3 && scores[lang] > bestScore * 1.2) {
            bestLang = lang;
            bestScore = scores[lang];
        }
    }

    return bestLang;
}

export function detectEmailLanguage({ subject = '', text = '', content = '' } = {}) {
    const cleanedPlain = cleanNoise(text);
    const cleanedBody = cleanedPlain.length >= 24 ? cleanedPlain : cleanNoise(stripHtml(content));
    const cleanedSubject = cleanNoise(subject);
    const sample = `${cleanedSubject} ${cleanedBody}`.trim().slice(0, 3000);

    if (!sample) return null;

    const han = countMatches(sample, /\p{Script=Han}/gu);
    const kana = countMatches(sample, /[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
    const hangul = countMatches(sample, /\p{Script=Hangul}/gu);
    const cyrillic = countMatches(sample, /\p{Script=Cyrillic}/gu);
    const arabic = countMatches(sample, /\p{Script=Arabic}/gu);
    const thai = countMatches(sample, /\p{Script=Thai}/gu);
    const devanagari = countMatches(sample, /\p{Script=Devanagari}/gu);
    const greek = countMatches(sample, /\p{Script=Greek}/gu);
    const hebrew = countMatches(sample, /\p{Script=Hebrew}/gu);
    const latin = countMatches(sample, /\p{Script=Latin}/gu);

    const total = han + kana + hangul + cyrillic + arabic + thai + devanagari + greek + hebrew + latin;
    if (total < 12) return null;

    // Check Japanese before Chinese because Japanese mixes Kana and Han (Kanji)
    if (kana >= 3 && (kana / total >= 0.04 || (kana + han) / total >= 0.25)) {
        return 'ja';
    }
    if (hangul >= 4 && hangul / total >= 0.12) {
        return 'ko';
    }
    if (cyrillic >= 6 && cyrillic / total >= 0.2) {
        return 'ru';
    }
    if (arabic >= 6 && arabic / total >= 0.2) {
        return 'ar';
    }
    if (thai >= 6 && thai / total >= 0.2) {
        return 'th';
    }
    if (devanagari >= 6 && devanagari / total >= 0.2) {
        return 'hi';
    }
    if (greek >= 6 && greek / total >= 0.2) {
        return 'el';
    }
    if (hebrew >= 6 && hebrew / total >= 0.2) {
        return 'he';
    }

    // Chinese emails often contain English brand/technical terms; allow a forgiving Han threshold
    if (han >= 6 && (han / total >= 0.15 || han >= 15)) {
        return 'zh';
    }

    if (latin >= 18 && latin / total >= 0.65) {
        return detectLatinLanguage(sample);
    }

    return null;
}

export function detectForeignEmail(email, uiLocale = 'zh') {
    if (!email) return null;
    const normalizedUi = String(uiLocale || 'zh').toLowerCase().startsWith('en') ? 'en' : 'zh';
    const detected = detectEmailLanguage(email);
    if (!detected || detected === normalizedUi) {
        return null;
    }
    return {
        code: detected,
        targetLang: normalizedUi === 'en' ? 'en' : 'zh-CN'
    };
}
