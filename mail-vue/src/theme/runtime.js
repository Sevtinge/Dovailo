import { reactive, markRaw } from 'vue';
import { useSettingStore } from '@/store/setting.js';
import { useUiStore } from '@/store/ui.js';
import { applyAccentColor, DEFAULT_ACCENT_COLOR } from '@/utils/theme-color.js';
import { createThemeSdk, buildThemeAssetUrl } from './sdk.js';

export const BUILTIN_THEME_ID = '__builtin__';
const SAFE_MODE_STORAGE_KEY = 'dovailo_safe_theme';
const PREVIEW_THEME_STORAGE_KEY = 'dovailo_preview_theme_id';
const THEME_CACHE_STORAGE_KEY = 'dovailo_theme_cache';

const ALLOWED_VIEW_SLOTS = new Set([
    'layout',
    'aside',
    'header',
    'mobile-subnav',
    'mobile-tabbar',
    'user-mobile-controls',
    'user-mobile-list',
    'role-mobile-controls',
    'role-mobile-list',
    'login',
    'email',
    'content',
    'star',
    'trash',
    'send',
    'draft',
    '404'
]);

const ALLOWED_WIDGET_SLOTS = new Set([
    'app-root',
    'header-extra',
    'login-extra'
]);

const LOAD_TIMEOUT_MS = 10000;

let currentCleanup = null;
let loadSeq = 0;

export const themeRuntime = reactive({
    status: 'idle', // idle | loading | active | error | safe-mode
    safeMode: false,
    previewThemeId: '',
    activeTheme: null,
    sdk: null,
    views: {},
    widgets: {},
    lastError: '',
    slotErrors: {},
    revisionKey: 0
});

function checkInitialSafeMode() {
    try {
        const url = new URL(window.location.href);
        if (url.pathname === '/_safe-theme') {
            sessionStorage.setItem(SAFE_MODE_STORAGE_KEY, '1');
            sessionStorage.removeItem(PREVIEW_THEME_STORAGE_KEY);
            localStorage.removeItem(THEME_CACHE_STORAGE_KEY);
            return true;
        }
        const safeParam = url.searchParams.get('safe_theme');
        if (safeParam === '1' || safeParam === 'true') {
            sessionStorage.setItem(SAFE_MODE_STORAGE_KEY, '1');
            sessionStorage.removeItem(PREVIEW_THEME_STORAGE_KEY);
            return true;
        }
        if (safeParam === '0' || safeParam === 'false') {
            sessionStorage.removeItem(SAFE_MODE_STORAGE_KEY);
            return false;
        }
        return sessionStorage.getItem(SAFE_MODE_STORAGE_KEY) === '1';
    } catch {
        return false;
    }
}

function getStoredPreviewThemeId() {
    try {
        return sessionStorage.getItem(PREVIEW_THEME_STORAGE_KEY) || '';
    } catch {
        return '';
    }
}

function writeThemeVariablesCache(themeMeta) {
    try {
        if (!themeMeta) {
            localStorage.removeItem(THEME_CACHE_STORAGE_KEY);
            return;
        }
        localStorage.setItem(THEME_CACHE_STORAGE_KEY, JSON.stringify({
            id: themeMeta.id,
            revision: themeMeta.revision || '',
            variables: themeMeta.variables || { light: {}, dark: {} }
        }));
    } catch {
        // ignore storage quota errors
    }
}

function buildVariablesCss(themeId, variables) {
    const lightVars = variables?.light || {};
    const darkVars = variables?.dark || {};
    const toDecls = (map) => Object.entries(map)
        .filter(([k, v]) => /^--[a-zA-Z0-9_-]{1,64}$/.test(k) && typeof v === 'string' && v.trim())
        .map(([k, v]) => `  ${k}: ${v.trim()};`)
        .join('\n');

    const lightDecls = toDecls(lightVars);
    const darkDecls = toDecls(darkVars);

    const blocks = [];
    if (lightDecls) {
        blocks.push(`html[data-custom-theme="${themeId}"] {\n${lightDecls}\n}`);
    }
    if (darkDecls) {
        blocks.push(`html.dark[data-custom-theme="${themeId}"] {\n${darkDecls}\n}`);
    }
    return blocks.join('\n');
}

function injectVariablesStyle(themeMeta) {
    removeVariablesStyle();
    const css = buildVariablesCss(themeMeta.id, themeMeta.variables);
    if (!css) return;
    const styleEl = document.createElement('style');
    styleEl.id = 'dovailo-theme-vars';
    styleEl.setAttribute('data-dovailo-theme', themeMeta.id);
    styleEl.textContent = css;
    document.head.appendChild(styleEl);
}

function removeVariablesStyle() {
    document.getElementById('dovailo-theme-vars')?.remove();
    document.getElementById('dovailo-theme-vars-preload')?.remove();
}

function removeThemeStylesheets() {
    document.querySelectorAll('link[data-dovailo-theme-style]').forEach(el => el.remove());
}

function loadStylesheet(href, themeId) {
    return new Promise((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.setAttribute('data-dovailo-theme-style', themeId);
        let settled = false;
        const done = () => {
            if (settled) return;
            settled = true;
            resolve();
        };
        link.onload = done;
        link.onerror = () => {
            console.warn('[ThemeRuntime] Failed to load stylesheet:', href);
            done();
        };
        setTimeout(done, 5000);
        document.head.appendChild(link);
    });
}

async function importModuleWithTimeout(url) {
    let timer = null;
    try {
        return await Promise.race([
            import(/* @vite-ignore */ url),
            new Promise((_, reject) => {
                timer = setTimeout(() => {
                    reject(new Error(`加载主题入口超时 (${LOAD_TIMEOUT_MS / 1000}s): ${url}`));
                }, LOAD_TIMEOUT_MS);
            })
        ]);
    } finally {
        if (timer) clearTimeout(timer);
    }
}

function cleanupCurrentTheme() {
    if (typeof currentCleanup === 'function') {
        try {
            currentCleanup();
        } catch (err) {
            console.error('[ThemeRuntime] cleanup error:', err);
        }
    }
    currentCleanup = null;
    removeThemeStylesheets();
    removeVariablesStyle();
    document.documentElement.removeAttribute('data-custom-theme');
    themeRuntime.views = {};
    themeRuntime.widgets = {};
    themeRuntime.slotErrors = {};
    themeRuntime.sdk = null;
    if (typeof window !== 'undefined') {
        delete window.__DOVAILO_THEME_SDK__;
    }
}

export function resolveTargetTheme() {
    const settingStore = useSettingStore();
    const uiStore = useUiStore();
    const cfg = settingStore.settings?.themeConfig || {};
    const themes = Array.isArray(cfg.themes) ? cfg.themes : [];

    if (themeRuntime.safeMode) {
        return null;
    }

    if (themeRuntime.previewThemeId) {
        if (themeRuntime.previewThemeId === BUILTIN_THEME_ID) {
            return null;
        }
        const previewHit = themes.find(t => t.id === themeRuntime.previewThemeId);
        if (previewHit) return previewHit;
    }

    if (cfg.allowUserSwitch !== false && uiStore.customThemeId) {
        if (uiStore.customThemeId === BUILTIN_THEME_ID) {
            return null;
        }
        const userHit = themes.find(t => t.id === uiStore.customThemeId);
        if (userHit) return userHit;
    }

    if (cfg.activeThemeId) {
        return themes.find(t => t.id === cfg.activeThemeId) || null;
    }

    return null;
}

export function syncThemeAccentCompatibility(themeMeta) {
    const uiStore = useUiStore();
    const vars = uiStore.dark ? themeMeta?.variables?.dark : themeMeta?.variables?.light;
    // If custom theme explicitly overrides --el-color-primary and user is still on default blue accent,
    // remove inline override so the theme's CSS variable rule takes precedence cleanly.
    if (themeMeta && vars && vars['--el-color-primary'] && (!uiStore.accentColor || uiStore.accentColor === DEFAULT_ACCENT_COLOR)) {
        const rootStyle = document.documentElement.style;
        rootStyle.removeProperty('--el-color-primary');
        rootStyle.removeProperty('--el-color-primary-dark-2');
        rootStyle.removeProperty('--el-color-primary-light-3');
        rootStyle.removeProperty('--el-color-primary-light-5');
        rootStyle.removeProperty('--el-color-primary-light-7');
        rootStyle.removeProperty('--el-color-primary-light-8');
        rootStyle.removeProperty('--el-color-primary-light-9');
        rootStyle.removeProperty('--accent-rgb');
        rootStyle.removeProperty('--accent-active-text');
        rootStyle.removeProperty('--login-switch-color');
        rootStyle.removeProperty('--dovailo-grad');
        rootStyle.removeProperty('--dovailo-badge-grad');
        rootStyle.removeProperty('--choose-account-background');
    } else {
        applyAccentColor(uiStore.accentColor || DEFAULT_ACCENT_COLOR, Boolean(uiStore.dark));
    }
}

export async function applyActiveTheme({ force = false } = {}) {
    const seq = ++loadSeq;
    themeRuntime.safeMode = checkInitialSafeMode();
    themeRuntime.previewThemeId = getStoredPreviewThemeId();

    if (themeRuntime.safeMode) {
        cleanupCurrentTheme();
        themeRuntime.activeTheme = null;
        themeRuntime.status = 'safe-mode';
        themeRuntime.lastError = '';
        themeRuntime.revisionKey++;
        syncThemeAccentCompatibility(null);
        return;
    }

    const target = resolveTargetTheme();
    const current = themeRuntime.activeTheme;

    if (!force && current?.id === target?.id && current?.revision === target?.revision) {
        syncThemeAccentCompatibility(target);
        return;
    }

    cleanupCurrentTheme();
    themeRuntime.lastError = '';

    if (!target) {
        themeRuntime.activeTheme = null;
        themeRuntime.status = 'idle';
        writeThemeVariablesCache(null);
        themeRuntime.revisionKey++;
        syncThemeAccentCompatibility(null);
        return;
    }

    themeRuntime.status = 'loading';
    themeRuntime.activeTheme = target;
    document.documentElement.setAttribute('data-custom-theme', target.id);
    injectVariablesStyle(target);
    writeThemeVariablesCache(target);
    syncThemeAccentCompatibility(target);

    try {
        // 1. Load theme stylesheets in order
        const styles = Array.isArray(target.styles) ? target.styles : [];
        for (const relStyle of styles) {
            if (seq !== loadSeq) return;
            const href = buildThemeAssetUrl(target, relStyle);
            if (href) {
                await loadStylesheet(href, target.id);
            }
        }

        // 2. Dynamically load ESM entry module if provided
        if (target.entry) {
            const entryUrl = buildThemeAssetUrl(target, target.entry);
            const mod = await importModuleWithTimeout(entryUrl);
            if (seq !== loadSeq) return;

            const plugin = mod?.default || mod;
            if (!plugin || (typeof plugin !== 'object' && typeof plugin !== 'function')) {
                throw new Error('主题入口模块必须默认导出一个主题定义对象或工厂函数');
            }

            const sdk = createThemeSdk(target, {
                enterSafeMode,
                exitPreview: clearPreviewTheme,
                reloadTheme: () => applyActiveTheme({ force: true })
            });

            const resolvedDef = typeof plugin === 'function' ? await plugin(sdk) : plugin;
            if (seq !== loadSeq) return;

            if (typeof resolvedDef?.setup === 'function') {
                const cleanup = await resolvedDef.setup(sdk);
                if (seq !== loadSeq) {
                    if (typeof cleanup === 'function') cleanup();
                    return;
                }
                if (typeof cleanup === 'function') {
                    currentCleanup = cleanup;
                }
            }

            const nextViews = {};
            if (resolvedDef?.views && typeof resolvedDef.views === 'object') {
                for (const [slotName, comp] of Object.entries(resolvedDef.views)) {
                    if (ALLOWED_VIEW_SLOTS.has(slotName) && comp) {
                        nextViews[slotName] = markRaw(comp);
                    }
                }
            }

            const nextWidgets = {};
            if (resolvedDef?.widgets && typeof resolvedDef.widgets === 'object') {
                for (const [slotName, comp] of Object.entries(resolvedDef.widgets)) {
                    if (ALLOWED_WIDGET_SLOTS.has(slotName) && comp) {
                        nextWidgets[slotName] = markRaw(comp);
                    }
                }
            }

            themeRuntime.sdk = markRaw(sdk);
            themeRuntime.views = nextViews;
            themeRuntime.widgets = nextWidgets;
            if (typeof window !== 'undefined') {
                window.__DOVAILO_THEME_SDK__ = sdk;
            }
        }

        themeRuntime.status = 'active';
        themeRuntime.revisionKey++;
    } catch (err) {
        if (seq !== loadSeq) return;
        console.error('[ThemeRuntime] Failed to load custom theme:', err);
        cleanupCurrentTheme();
        themeRuntime.activeTheme = null;
        themeRuntime.status = 'error';
        themeRuntime.lastError = err?.message || String(err);
        themeRuntime.revisionKey++;
        syncThemeAccentCompatibility(null);
    }
}

export function reportSlotError(slotName, err) {
    const msg = err?.message || String(err || 'Unknown component error');
    console.error(`[ThemeRuntime] Slot "${slotName}" crashed, falling back to built-in view:`, err);
    themeRuntime.slotErrors = {
        ...themeRuntime.slotErrors,
        [slotName]: msg
    };
    themeRuntime.lastError = `槽位 [${slotName}] 渲染异常已自动回退：${msg}`;
}

export function enterSafeMode() {
    try {
        sessionStorage.setItem(SAFE_MODE_STORAGE_KEY, '1');
        sessionStorage.removeItem(PREVIEW_THEME_STORAGE_KEY);
    } catch {
        // ignore
    }
    return applyActiveTheme({ force: true });
}

export function exitSafeMode() {
    try {
        sessionStorage.removeItem(SAFE_MODE_STORAGE_KEY);
        const url = new URL(window.location.href);
        if (url.searchParams.has('safe_theme')) {
            url.searchParams.delete('safe_theme');
            window.history.replaceState({}, '', url.toString());
        }
    } catch {
        // ignore
    }
    return applyActiveTheme({ force: true });
}

export function previewTheme(themeId) {
    try {
        if (themeId) {
            sessionStorage.setItem(PREVIEW_THEME_STORAGE_KEY, themeId);
            sessionStorage.removeItem(SAFE_MODE_STORAGE_KEY);
        } else {
            sessionStorage.removeItem(PREVIEW_THEME_STORAGE_KEY);
        }
    } catch {
        // ignore
    }
    return applyActiveTheme({ force: true });
}

export function clearPreviewTheme() {
    return previewTheme('');
}
