import http from '@/axios/index.js';

export function loginUserInfo() {
    return http.get('/my/loginUserInfo')
}

export function resetPassword(password) {
    return http.put('/my/resetPassword', {password})
}

export function userDelete() {
    return http.delete('/my/delete')
}

export function setAvatar(avatar) {
    return http.put('/my/setAvatar', {avatar})
}

export function setUiTheme(uiTheme) {
    return http.put('/my/setUiTheme', {uiTheme}, {noMsg: true})
}

export function deleteAvatar() {
    return http.delete('/my/deleteAvatar')
}

export function mcpTokenList() {
    return http.get('/my/mcpTokens')
}

export function mcpTokenCreate(name, scope = 'read_write') {
    return http.post('/my/mcpTokens', {name, scope})
}

export function mcpTokenDelete(tokenId) {
    return http.delete('/my/mcpTokens', {params: {tokenId}})
}

export function mcpAuditConfigGet() {
    return http.get('/my/mcpAuditConfig')
}

export function mcpAuditConfigSet(enabled) {
    return http.put('/my/mcpAuditConfig', {enabled})
}

export function mcpAuditLogsList(params = {}) {
    return http.get('/my/mcpAuditLogs', {params})
}

export function mcpAuditLogsClear() {
    return http.delete('/my/mcpAuditLogs')
}

