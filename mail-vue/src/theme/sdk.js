import * as VueRuntime from 'vue';
import { RouterView, RouterLink } from 'vue-router';
import { Icon } from '@iconify/vue';
import { ElDropdown, ElDropdownMenu, ElDropdownItem, ElInput } from 'element-plus';
import router from '@/router/index.js';
import i18n from '@/i18n/index.js';
import { useUiStore } from '@/store/ui.js';
import { useSettingStore } from '@/store/setting.js';
import { useUserStore } from '@/store/user.js';
import { useAccountStore } from '@/store/account.js';
import { useEmailStore } from '@/store/email.js';
import { useUnreadStore } from '@/store/unread.js';
import { useSendStore } from '@/store/send.js';
import { userDraftStore as useDraftStore } from '@/store/draft.js';
import { useAllEmailStore } from '@/store/all-email.js';
import * as emailApi from '@/request/email.js';
import * as accountApi from '@/request/account.js';
import * as starApi from '@/request/star.js';
import * as loginApi from '@/request/login.js';
import * as settingApi from '@/request/setting.js';
import * as myApi from '@/request/my.js';
import { cvtR2Url } from '@/utils/convert.js';
import { hasPerm } from '@/perm/perm.js';
import { applyAccentColor } from '@/utils/theme-color.js';

export const THEME_SDK_VERSION = 1;

export function buildThemeAssetUrl(themeMeta, relPath) {
    if (!relPath) return '';
    if (/^https?:\/\//i.test(relPath) || relPath.startsWith('data:')) {
        return relPath;
    }
    const cleanRel = String(relPath).replace(/^\/+/, '');
    const prefix = String(themeMeta?.prefix || '').replace(/^\/+/, '');
    if (!prefix) return '';
    return cvtR2Url(prefix + cleanRel);
}

/**
 * Create the versioned host SDK object passed to custom theme ESM modules.
 */
export function createThemeSdk(themeMeta, runtimeActions = {}) {
    const stores = {
        get ui() { return useUiStore(); },
        get setting() { return useSettingStore(); },
        get user() { return useUserStore(); },
        get account() { return useAccountStore(); },
        get email() { return useEmailStore(); },
        get unread() { return useUnreadStore(); },
        get send() { return useSendStore(); },
        get draft() { return useDraftStore(); },
        get allEmail() { return useAllEmailStore(); }
    };

    const sdk = {
        sdkVersion: THEME_SDK_VERSION,
        theme: Object.freeze({
            id: themeMeta?.id || '',
            name: themeMeta?.name || '',
            version: themeMeta?.version || '',
            revision: themeMeta?.revision || '',
            author: themeMeta?.author || '',
            description: themeMeta?.description || '',
            prefix: themeMeta?.prefix || ''
        }),
        vue: VueRuntime,
        router,
        i18n: {
            t: (...args) => i18n.global.t(...args),
            te: (...args) => i18n.global.te(...args),
            get locale() { return i18n.global.locale.value; },
            set locale(val) { i18n.global.locale.value = val; }
        },
        stores,
        api: {
            email: emailApi,
            account: accountApi,
            star: starApi,
            login: loginApi,
            setting: settingApi,
            my: myApi
        },
        utils: {
            cvtR2Url,
            hasPerm,
            applyAccentColor
        },
        components: {
            RouterView,
            RouterLink,
            Icon,
            ElDropdown,
            ElDropdownMenu,
            ElDropdownItem,
            ElInput
        },
        assetUrl(relPath) {
            return buildThemeAssetUrl(themeMeta, relPath);
        },
        actions: {
            enterSafeMode: runtimeActions.enterSafeMode || (() => {}),
            exitPreview: runtimeActions.exitPreview || (() => {}),
            reloadTheme: runtimeActions.reloadTheme || (() => Promise.resolve())
        }
    };

    return sdk;
}
