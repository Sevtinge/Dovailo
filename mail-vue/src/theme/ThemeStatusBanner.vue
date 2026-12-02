<template>
  <div
    v-if="showBanner"
    style="position:fixed;right:16px;bottom:16px;z-index:2147483000;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:rgba(15,23,42,0.94);color:#F8FAFC;font-size:13px;line-height:1.4;box-shadow:0 12px 32px rgba(0,0,0,0.32);border:1px solid rgba(255,255,255,0.14);backdrop-filter:blur(10px);max-width:calc(100vw - 32px);"
  >
    <span v-if="themeRuntime.safeMode" style="display:inline-flex;align-items:center;gap:6px;">
      <span style="width:8px;height:8px;border-radius:50%;background:#F59E0B;flex-shrink:0;"></span>
      <span>{{ $t('themeSafeModeActive') }}</span>
    </span>
    <span v-else-if="themeRuntime.previewThemeId" style="display:inline-flex;align-items:center;gap:6px;">
      <span style="width:8px;height:8px;border-radius:50%;background:#38BDF8;flex-shrink:0;"></span>
      <span>{{ $t('themePreviewingLabel', { name: previewThemeName }) }}</span>
    </span>
    <button
      v-if="themeRuntime.safeMode"
      type="button"
      @click="handleExitSafe"
      style="padding:4px 10px;border-radius:7px;background:#3B82F6;color:#FFFFFF;font-size:12px;font-weight:500;cursor:pointer;border:none;white-space:nowrap;"
    >
      {{ $t('themeExitSafeMode') }}
    </button>
    <button
      v-else
      type="button"
      @click="handleExitPreview"
      style="padding:4px 10px;border-radius:7px;background:#3B82F6;color:#FFFFFF;font-size:12px;font-weight:500;cursor:pointer;border:none;white-space:nowrap;"
    >
      {{ $t('themeExitPreview') }}
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSettingStore } from '@/store/setting.js';
import { themeRuntime, exitSafeMode, clearPreviewTheme, BUILTIN_THEME_ID } from './runtime.js';

const { t } = useI18n();
const settingStore = useSettingStore();

const showBanner = computed(() => Boolean(themeRuntime.safeMode || themeRuntime.previewThemeId));

const previewThemeName = computed(() => {
  if (themeRuntime.previewThemeId === BUILTIN_THEME_ID) {
    return t('themeBuiltinName');
  }
  const list = settingStore.settings?.themeConfig?.themes || [];
  const hit = list.find(item => item.id === themeRuntime.previewThemeId);
  return hit?.name || themeRuntime.previewThemeId;
});

function handleExitSafe() {
  exitSafeMode();
}

function handleExitPreview() {
  clearPreviewTheme();
}
</script>
