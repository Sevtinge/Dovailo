<template>
  <el-container class="layout">
    <div
        :class="(uiStore.asideShow && isMobile)? 'overlay-show':'overlay-hide'"
        @click="uiStore.asideShow = false"
    ></div>
    <el-aside
        class="aside"
        :class="uiStore.asideShow ? 'aside-show' : 'el-aside-hide'">
      <ThemeViewSlot name="aside" :fallback="Aside" :protect-admin="true" />
    </el-aside>
    <el-container class="main-container">
      <el-main class="layout-main">
        <el-header class="layout-header">
            <ThemeViewSlot name="header" :fallback="Header" :protect-admin="true" />
        </el-header>
        <ThemeViewSlot name="mobile-subnav" :fallback="MobileSubnav" />
        <Main />
        <ThemeViewSlot name="mobile-tabbar" :fallback="MobileTabbar" />
      </el-main>
    </el-container>
  </el-container>
  <writer ref="writerRef" />
</template>

<script setup>
import Aside from '@/layout/aside/index.vue'
import Header from '@/layout/header/index.vue'
import Main from '@/layout/main/index.vue'
import ThemeViewSlot from '@/theme/ThemeViewSlot.vue'
import MobileSubnav from '@/layout/mobile-subnav/index.vue'
import MobileTabbar from '@/layout/mobile-tabbar/index.vue'
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import {useUiStore} from "@/store/ui.js";
import writer from '@/layout/write/index.vue'
import {syncPush} from "@/push/push.js";
import {useSettingStore} from "@/store/setting.js";
import {useUnreadStore} from "@/store/unread.js";
import {inboxWs, isAutoRefreshEnabled} from "@/websocket/client.js";

const uiStore = useUiStore();
const settingStore = useSettingStore();
const unreadStore = useUnreadStore();
const inboxUnreadRealtime = {
  isEnabled: () => isAutoRefreshEnabled(settingStore.settings.autoRefresh),
  onMessage: () => unreadStore.scheduleRefresh(),
  onReconnect: () => unreadStore.scheduleRefresh(),
}
const writerRef = ref({})
const isMobile = ref(window.innerWidth < 1025)
watch(() => settingStore.settings.autoRefresh, () => {
  inboxWs.sync()
})

const handleResize = () => {
  isMobile.value = window.innerWidth < 1025
  uiStore.asideShow = window.innerWidth > 1024;
}

onMounted(() => {
  uiStore.writerRef = writerRef

  window.addEventListener('resize', handleResize)
  handleResize()
  syncPush()
  if (localStorage.getItem('token')) {
    unreadStore.refresh()?.catch(err => console.error(err))
    inboxWs.start(inboxUnreadRealtime)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  inboxWs.stop(inboxUnreadRealtime)
})
</script>

<style lang="scss" scoped>
.el-aside-hide {
  position: fixed;
  left: 0;
  top: 0;
  height: 100%;
  height: 100dvh;
  z-index: 100;
  transform: translate3d(-100%, 0, 0);
  pointer-events: none;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.aside-show {
  -webkit-box-shadow: var(--aside-right-border);
  box-shadow: var(--aside-right-border);
  transform: translate3d(0, 0, 0);
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  z-index: 101;
  @media (max-width: 1024px) {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 101;
    height: 100%;
    height: 100dvh;
    background: var(--aside-backgound);
    box-shadow: 12px 0 32px rgba(0, 0, 0, 0.28);
  }
}

.el-aside {
  width: auto;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.layout {
  height: 100%;
  height: 100dvh;
  position: fixed;
  width: 100%;
  top: 0;
  left: 0;
  overflow: hidden;
}

.main-container {
  height: 100%;
  min-width: 0;
  background: var(--el-bg-color);
  overflow: hidden;
}

.el-main,
.layout-main {
  padding: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.el-header,
.layout-header {
  position: relative;
  z-index: 80;
  flex-shrink: 0;
  height: 60px;
  background: var(--el-bg-color);
  border-bottom: solid 1px var(--el-border-color);
  padding: 0;
  @media (max-width: 767px) {
    height: calc(52px + var(--safe-top));
    padding-top: var(--safe-top);
    padding-left: var(--safe-left);
    padding-right: var(--safe-right);
    background: color-mix(in srgb, var(--el-bg-color) 92%, transparent);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
  }
}

.overlay-show {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100dvh;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  z-index: 99;
  transition: opacity 0.22s ease;
}

.overlay-hide {
  display: flex;
  pointer-events: none;
  opacity: 0;
}

</style>

<style lang="scss">
@media (max-width: 767px) {
  html:not([data-theme-mobile-drawer="true"]) .layout > .aside,
  html:not([data-theme-mobile-drawer="true"]) .layout > .aside-show,
  html:not([data-theme-mobile-drawer="true"]) .layout > .el-aside-hide,
  html:not([data-theme-mobile-drawer="true"]) .layout > .overlay-show,
  html:not([data-theme-mobile-drawer="true"]) .layout > .overlay-hide {
    display: none !important;
  }
}
</style>
