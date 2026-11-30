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
