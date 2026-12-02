<template>
  <el-scrollbar class="scroll">
    <div>
      <div class="title" :class="{ 'title-display': titleUsesDisplayFont }">
        <img class="logo" :src="logoUrl" alt="" />
        <div>{{settingStore.settings.title}}</div>
      </div>
      <button v-perm="'email:send'" class="compose-bar" type="button" @click="openCompose">
        <Icon icon="hugeicons:quill-write-01" width="22" height="22" />
        <span>{{ $t('compose') }}</span>
      </button>
      <el-menu :collapse="false" text-color="#fff" active-text-color="#fff" style="margin-top: 6px">
        <el-menu-item @click="navigate('email')" index="email"
                      :class="['inbox-item', route.meta.name === 'email' ? 'choose-item' : '']">
          <Icon icon="hugeicons:mailbox-01" width="20" height="20" />
          <span class="menu-name" style="margin-left: 16px">{{$t('inbox')}}</span>
          <span v-if="unreadStore.total" class="unread-badge" :title="$t('unreadMails', { count: unreadStore.total })">{{ unreadStore.total > 99 ? '99+' : unreadStore.total }}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('send')" index="send" v-perm="'email:send'"
                      :class="route.meta.name === 'send' ? 'choose-item' : ''">
          <Icon icon="cil:send" width="20" height="20" />
          <span class="menu-name" style="margin-left: 16px">{{$t('sent')}}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('draft')" index="draft" v-perm="'email:send'"
                      :class="route.meta.name === 'draft' ? 'choose-item' : ''">
          <Icon icon="ep:document" width="19" height="19" />
          <span class="menu-name" style="margin-left: 17px">{{$t('drafts')}}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('star')" index="star"
                      :class="route.meta.name === 'star' ? 'choose-item' : ''">
          <Icon icon="solar:star-line-duotone" width="20" height="20" />
          <span class="menu-name" style="margin-left: 16px">{{$t('starred')}}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('trash')" index="trash"
                      :class="route.meta.name === 'trash' ? 'choose-item' : ''">
          <Icon icon="hugeicons:delete-02" width="19" height="19" />
          <span class="menu-name" style="margin-left: 16px">{{$t('trash')}}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('setting')" index="setting"
                      :class="route.meta.name === 'setting' ? 'choose-item' : ''">
          <Icon icon="fluent:settings-48-regular" width="20" height="20" />
          <span class="menu-name" style="margin-left: 16px">{{$t('settings')}}</span>
        </el-menu-item>
        <div class="manage-title" v-perm="['all-email:query','user:query','role:query','setting:query','analysis:query','reg-key:query']">
          <div>{{$t('manage')}}</div>
        </div>
        <el-menu-item @click="navigate('analysis')" index="analysis" v-perm="'analysis:query'"
                      :class="route.meta.name === 'analysis' ? 'choose-item' : ''">
          <Icon icon="fluent:data-pie-20-regular" width="24" height="24" />
          <span class="menu-name" style="margin-left: 13px">{{$t('analytics')}}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('user')" index="user" v-perm="'user:query'"
                      :class="route.meta.name === 'user' ? 'choose-item' : ''">
          <Icon icon="si:user-alt-2-line" width="20" height="20" />
          <span class="menu-name" style="margin-left: 16px">{{$t('allUsers')}}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('all-email')" index="all-email" v-perm="'all-email:query'"
                      :class="route.meta.name === 'all-email' ? 'choose-item' : ''">
          <Icon icon="fluent:mail-list-28-regular" width="22" height="22" />
          <span class="menu-name" style="margin-left: 15px">{{$t('allMail')}}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('role')" index="role" v-perm="'role:query'"
                      :class="route.meta.name === 'role' ? 'choose-item' : ''">
          <Icon icon="fluent:lock-closed-16-regular" width="22" height="22" />
          <span class="menu-name" style="margin-left: 15px">{{$t('permissions')}}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('reg-key')" index="reg-key" v-perm="'reg-key:query'"
                      :class="route.meta.name === 'reg-key' ? 'choose-item' : ''">
          <Icon icon="fluent:fingerprint-20-filled" width="22" height="22" />
          <span class="menu-name" style="margin-left: 15px">{{$t('inviteCode')}}</span>
        </el-menu-item>
        <el-menu-item @click="navigate('sys-setting')" index="sys-setting" v-perm="'setting:query'"
                      :class="route.meta.name === 'sys-setting' ? 'choose-item' : ''">
          <Icon icon="eos-icons:system-ok-outlined" width="18" height="18" style="margin-left: 2px" />
          <span class="menu-name" style="margin-left: 17px">{{$t('SystemSettings')}}</span>
        </el-menu-item>
      </el-menu>
    </div>
  </el-scrollbar>
</template>

<script setup>
import router from "@/router/index.js";
import {computed} from "vue";
import { useRoute } from "vue-router";
import {Icon} from "@iconify/vue";
import {useSettingStore} from "@/store/setting.js";
import {useUiStore} from "@/store/ui.js";
import {useUnreadStore} from "@/store/unread.js";

const settingStore = useSettingStore();
const uiStore = useUiStore();
const unreadStore = useUnreadStore();
const route = useRoute();
const logoUrl = `${import.meta.env.BASE_URL}mail.png`
const titleUsesDisplayFont = computed(() => !/\p{Script=Han}/u.test(settingStore.settings.title || ''))

function openCompose() {
  if (window.innerWidth < 1025) {
    uiStore.asideShow = false
  }
  uiStore.writerRef.open()
}

function navigate(name) {
  if (window.innerWidth < 1025) {
    uiStore.asideShow = false
  }
  if (!['email', 'send', 'content'].includes(name)) {
    uiStore.accountShow = false
  }
  if (route.name !== name) {
    router.push({ name }).catch(() => {})
  }
}

</script>

<style lang="scss" scoped>

@font-face {
  font-family: "BAHAMASB";
  src: url("/fonts/BAHAMASB.woff") format("woff");
  font-weight: normal;
  font-style: normal;
  font-display: swap;
}

.title {
  margin: 14px 12px 12px;
  height: 46px;
  border-radius: 12px;
  display: flex;
  position: relative;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.01em;
  align-items: center;
  justify-content: flex-start;
  gap: 11px;
  color: #f8fafc;
  transition: all 0.25s ease;
  max-width: 236px;
  padding: 0 8px;
  > div {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    max-width: calc(236px - 16px - 38px - 11px);
  }

  .logo {
    width: 34px;
    height: 34px;
    padding: 4px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.1);
    flex-shrink: 0;
    object-fit: contain;
  }

  .user-right-icon {
    align-self: center;
    position: absolute;
    font-size: 12px;
    right: 8px;
    color: #ffffff;
  }
}

.title.title-display {
  font-family: "BAHAMASB", Inter, "Helvetica Neue", Helvetica, sans-serif;
  font-size: 21px;
  font-weight: normal;
  letter-spacing: 0.01em;
}

.compose-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: calc(100% - 28px);
  height: 42px;
  margin: 4px 14px 16px;
  border: 0;
  border-radius: 12px;
  background: var(--dovailo-grad);
  background-size: 160% 100%;
  color: #ffffff;
  font-family: inherit;
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 8px 20px -6px rgba(var(--accent-rgb), 0.55);
  transition: background-position 0.35s ease, transform 0.2s ease, box-shadow 0.25s ease;

  &:hover {
    background-position: 100% 0;
    transform: translateY(-1px);
    box-shadow: 0 12px 24px -6px rgba(56, 189, 248, 0.5);
  }

  &:active {
    transform: translateY(0);
  }

  @media (max-width: 767px) {
    display: none;
  }
}

.manage-title {
  margin-top: 18px;
  margin-bottom: 6px;
  padding-left: 22px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(148, 163, 184, 0.72);
}

.el-menu-item {
  --el-menu-item-height: 38px;
  position: relative;
  margin: 3px 12px !important;
  border-radius: 10px;
  height: 38px;
  line-height: 38px;
  padding: 0 12px !important;
  color: rgba(203, 213, 225, 0.85) !important;
  transition: background-color 0.2s ease, color 0.2s ease;

  @media (max-width: 767px) {
    --el-menu-item-height: 42px;
    height: 42px;
    line-height: 42px;
  }
}

.choose-item {
  font-weight: 600;
  color: #ffffff !important;
  background: var(--aside-menu-active-background) !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);

  &::before {
    content: "";
    position: absolute;
    left: 0;
    top: 9px;
    bottom: 9px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: var(--dovailo-badge-grad);
  }
}

@media (hover: hover) {
  .el-menu-item:hover {
    color: #ffffff !important;
    background: rgba(255, 255, 255, 0.07) !important;
  }
}

.inbox-item {
  display: flex;
}

.unread-badge {
  margin-left: auto;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dovailo-badge-grad);
  color: #fff;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 20px;
  text-align: center;
  flex-shrink: 0;
  box-shadow: 0 2px 8px rgba(var(--accent-rgb), 0.45);
}

.menu-name {
  user-select: none;
  font-size: 14px;
  line-height: 1.25;
}

:deep(.el-scrollbar__wrap--hidden-default) {
  background: var(--aside-bg-gradient, var(--aside-backgound)) !important;
}

:deep(.el-menu-item) {
  background: transparent;
}

:deep(.el-menu) {
  background: transparent;
}

.el-menu {
  border-right: 0;
  width: 252px;
}

:deep(.el-divider__text) {
  background: var(--aside-backgound);
  color: #FFFFFF;
}

.scroll {
  height: 100%;
  padding-top: var(--safe-top);
  padding-bottom: calc(32px + var(--safe-bottom));
  padding-left: var(--safe-left);
  box-sizing: border-box;
  background: var(--aside-bg-gradient, var(--aside-backgound));
}
</style>
