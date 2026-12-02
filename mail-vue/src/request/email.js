import http from '@/axios/index.js';

export function emailList(accountId, allReceive, emailId, timeSort, size, type, full, searchParams = {}) {
    const {type: searchType, text, startDate, endDate} = searchParams
    return http.get('/email/list', {params: {accountId, allReceive, emailId, timeSort, size, type, full, searchType, text, startDate, endDate}})
}

export function emailDelete(emailIds) {
    return http.delete('/email/delete?emailIds=' + emailIds)
}

export function emailTrashList(emailId, size, full) {
    return http.get('/email/trashList', {params: {emailId, size, full}})
}

export function emailRestore(emailIds) {
    return http.put('/email/restore', {emailIds})
}

export function emailPermanentDelete(emailIds) {
    return http.delete('/email/permanentDelete?emailIds=' + emailIds)
}

export function emailEmptyTrash() {
    return http.delete('/email/emptyTrash')
}

export function emailLatest(emailId, accountId, allReceive) {
    return http.get('/email/latest', {params: {emailId, accountId, allReceive}, noMsg: true, timeout: 35 * 1000})
}

export function emailUnreadCount() {
    return http.get('/email/unreadCount')
}

export function emailRead(emailIds) {
    return http.put('/email/read', {emailIds})
}

export function emailSend(form,progress) {
    return http.post('/email/send', form,{
        onUploadProgress: (e) => {
            progress(e)
        },
        noMsg: true
    })
}

export function emailAiSummarize(emailId, lang) {
    return http.post('/email/ai/summarize', {emailId, lang}, {timeout: 60 * 1000})
}

export function emailAiTranslate(emailId, targetLang) {
    return http.post('/email/ai/translate', {emailId, targetLang}, {timeout: 60 * 1000})
}

export function emailRaw(emailId) {
    return http.get('/email/raw', {params: {emailId}})
}

export async function emailDownload(emailId, fallbackName = 'email.eml') {
    const base = (import.meta.env.VITE_BASE_URL || '/api').replace(/\/$/, '')
    const resp = await fetch(`${base}/email/download?emailId=${encodeURIComponent(emailId)}`, {
        method: 'GET',
        headers: {
            Authorization: `${localStorage.getItem('token') || ''}`
        }
    })
    const contentType = resp.headers.get('content-type') || ''
    if (!resp.ok || contentType.includes('application/json')) {
        let msg = `Download failed (${resp.status})`
        try {
            const json = await resp.json()
            if (json?.message) msg = json.message
        } catch {}
        throw new Error(msg)
    }

    let filename = fallbackName
    const disp = resp.headers.get('content-disposition') || ''
    const utf8Match = disp.match(/filename\*=UTF-8''([^;]+)/i)
    if (utf8Match?.[1]) {
        try {
            filename = decodeURIComponent(utf8Match[1].trim())
        } catch {}
    } else {
        const plainMatch = disp.match(/filename="([^"]+)"/i)
        if (plainMatch?.[1]) {
            filename = plainMatch[1].trim()
        }
    }

    const blob = await resp.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return filename
}
