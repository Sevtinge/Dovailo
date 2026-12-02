<template>
  <el-config-provider :locale="settingStore.lang === 'zh' ? zhCn : null">
    <router-view />
    <ThemeWidgetSlot name="app-root" />
    <ThemeStatusBanner />
  </el-config-provider>
</template>
<script setup>
import { useI18n } from "vue-i18n";
import { onBeforeUnmount, onMounted, watch } from "vue";
import {useSettingStore} from "@/store/setting.js";
import {useUiStore} from "@/store/ui.js";
import {DEFAULT_ACCENT_COLOR} from "@/utils/theme-color.js";
import {applyActiveTheme, syncThemeAccentCompatibility, themeRuntime} from "@/theme/runtime.js";
import ThemeWidgetSlot from "@/theme/ThemeWidgetSlot.vue";
import ThemeStatusBanner from "@/theme/ThemeStatusBanner.vue";
const settingStore = useSettingStore()
const uiStore = useUiStore()
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import('@/icons/index.js')
const { locale } = useI18n()
locale.value = settingStore.lang
watch(() => settingStore.lang, () => locale.value = settingStore.lang)

const darkMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

function applyResolvedDark(nextIsDark) {
  document.documentElement.classList.toggle('dark', nextIsDark)
  document.getElementById('theme-color-meta')?.setAttribute(
    'content',
    nextIsDark ? '#141414' : '#FFFFFF'
  )
  uiStore.dark = nextIsDark
}

function handleSystemThemeChange(e) {
  if (uiStore.themeMode === 'auto') {
    applyResolvedDark(e.matches)
  }
}

onMounted(() => {
  if (!uiStore.themeMode) {
    uiStore.themeMode = uiStore.dark ? 'dark' : 'light'
  }
  if (!uiStore.accentColor) {
    uiStore.accentColor = DEFAULT_ACCENT_COLOR
  }
  if (uiStore.themeMode === 'auto') {
    applyResolvedDark(darkMediaQuery.matches)
  }
  syncThemeAccentCompatibility(themeRuntime.activeTheme)
  darkMediaQuery.addEventListener('change', handleSystemThemeChange)
})

watch(
  () => [uiStore.accentColor, uiStore.dark],
  () => {
    syncThemeAccentCompatibility(themeRuntime.activeTheme)
  },
  { immediate: true }
)

watch(
  () => uiStore.customThemeId,
  () => {
    void applyActiveTheme()
  }
)

onBeforeUnmount(() => {
  darkMediaQuery.removeEventListener('change', handleSystemThemeChange)
})
</script>
