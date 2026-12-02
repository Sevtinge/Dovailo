import http from '@/axios/index.js';

export function themeList() {
    return http.get('/theme/list');
}

export function themeUploadInit(manifest, files) {
    return http.post('/theme/uploadInit', { manifest, files });
}

export function themeUploadFile(sessionId, path, blob) {
    const formData = new FormData();
    formData.append('sessionId', sessionId);
    formData.append('path', path);
    const fileName = path.split('/').pop() || 'file';
    formData.append('file', blob, fileName);
    return http.post('/theme/uploadFile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60 * 1000
    });
}

export function themeUploadCommit(sessionId, uploadedPaths) {
    return http.post('/theme/commit', { sessionId, uploadedPaths });
}

export function themeUploadAbort(sessionId) {
    return http.post('/theme/abort', { sessionId }).catch(() => {});
}

export function themeActivate(themeId) {
    return http.put('/theme/activate', { themeId });
}

export function themeSetPolicy(allowUserSwitch) {
    return http.put('/theme/policy', { allowUserSwitch });
}

export function themeDelete(themeId) {
    return http.delete('/theme/delete', { params: { themeId } });
}
