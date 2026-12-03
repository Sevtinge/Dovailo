<template>
  <div class="header">
    <div class="header-btn">
      <hanburger class="mobile-hide-hamburger" @click="changeAside"></hanburger>
      <span class="breadcrumb-item">{{ $t(route.meta.title) }}</span>
    </div>
    <div v-perm="'email:send'" class="writer-box">
      <el-button
        class="writer"
        size="default"
        :aria-label="$t('compose')"
        @click="openSend"
      >
        <el-icon :size="23">
          <Icon icon="hugeicons:quill-write-01"/>
        </el-icon>
      </el-button>
    </div>
    <email-search
      v-if="showInboxSearch"
      :store="emailStore"
      :search-options="inboxSearchOptions"
      :class="{ 'account-show': accountPanelShow }"
      @search="returnToList('email')"
      @reset="returnToList('email')"
    />
    <email-search
      v-else-if="showSentSearch"
      :store="sendStore"
      :search-options="sentSearchOptions"
      :class="{ 'account-show': accountPanelShow }"
      @search="returnToList('send')"
      @reset="returnToList('send')"
    />
    <all-email-search
      v-else-if="showAllMailSearch"
      :class="{ 'account-show': accountPanelShow }"
      @search="returnToList('all-email')"
      @reset="returnToList('all-email')"
    />
    <div class="toolbar">
      <ThemeWidgetSlot name="header-extra" />
      <el-dropdown
        ref="userDropdownRef"
        trigger="click"
        placement="bottom-end"
        popper-class="detail-dropdown"
        @visible-change="userCardVisible = $event"
      >
        <div class="avatar">
          <div class="avatar-text">
            <img v-if="userAvatarUrl && !avatarLoadError" class="avatar-img" :src="userAvatarUrl" alt="" @error="avatarLoadError = true"/>
            <div v-else>{{ formatName(userStore.user.email) }}</div>
          </div>
          <Icon class="setting-icon" icon="mingcute:down-small-fill" width="24" height="24"/>
        </div>
        <template #dropdown>
          <div class="user-details">
            <div class="details-avatar">
              <img v-if="userAvatarUrl && !avatarLoadError" class="avatar-img" :src="userAvatarUrl" alt="" @error="avatarLoadError = true"/>
              <span v-else>{{ formatName(userStore.user.email) }}</span>
            </div>
            <div class="user-name">
              {{ userStore.user.name }}
            </div>
            <div class="detail-email" @click="copyEmail(userStore.user.email)" :title="$t('copy')">
              <span class="detail-email-text">{{ userStore.user.email }}</span>
              <Icon class="detail-email-copy" icon="fluent:copy-16-regular" width="13" height="13"/>
            </div>
            <div class="detail-user-type">
              <el-tag size="small" round>{{ userStore.user.role.name }}</el-tag>
            </div>
            <div class="action-info">
              <div class="action-tile">
                <div class="tile-head">
                  <span class="tile-icon">
                    <Icon icon="fluent:send-20-regular" width="14" height="14"/>
                  </span>
                  <span class="action-label">{{ cleanQuotaLabel($t('sendCount')) }}</span>
                </div>
                <div class="tile-body">
                  <template v-if="sendCount">
                    <div class="tile-metric-row">
                      <span class="action-num">{{ sendCount }}</span>
                      <span class="tile-sub">{{ sendType }}</span>
                    </div>
                    <div class="tile-progress" v-if="sendQuotaPercent !== null">
                      <div class="tile-progress-fill" :style="{ width: sendQuotaPercent + '%' }"></div>
                    </div>
                  </template>
                  <span v-else class="tile-status" :class="`is-${sendStatusTone}`">{{ sendType }}</span>
                </div>
              </div>
              <div class="action-tile">
                <div class="tile-head">
                  <span class="tile-icon">
                    <Icon icon="fluent:mail-add-20-regular" width="14" height="14"/>
                  </span>
                  <span class="action-label">{{ cleanQuotaLabel($t('accountCount')) }}</span>
                </div>
                <div class="tile-body">
                  <span v-if="settingStore.settings.manyEmail || settingStore.settings.addEmail" class="tile-status is-muted">
                    {{ $t('disabled') }}
                  </span>
                  <span v-else-if="accountCount && hasPerm('account:add')" class="action-num">
                    {{ $t('totalUserAccount', {msg: accountCount}) }}
                  </span>
                  <span v-else-if="!accountCount && hasPerm('account:add')" class="tile-status is-accent">
                    {{ $t('unlimited') }}
                  </span>
                  <span v-else-if="!hasPerm('account:add')" class="tile-status is-muted">
                    {{ $t('unauthorized') }}
                  </span>
                </div>
              </div>
            </div>
            <div class="logout">
              <el-button type="primary" :loading="logoutLoading" @click="clickLogout">{{ $t('logOut') }}</el-button>
            </div>
          </div>
        </template>
      </el-dropdown>
    </div>
  </div>
</template>

<script setup>
import router from "@/router";
import hanburger from '@/components/hamburger/index.vue'
import {logout} from "@/request/login.js";
import {clearLocalPush} from "@/push/push.js";
import {Icon} from "@iconify/vue";
import {useUiStore} from "@/store/ui.js";
import {useUserStore} from "@/store/user.js";
import {useRoute} from "vue-router";
import {computed, onBeforeUnmount, onMounted, ref, watch} from "vue";
import {useSettingStore} from "@/store/setting.js";
import {hasPerm} from "@/perm/perm.js"
import {useI18n} from "vue-i18n";
import {setExtend} from "@/utils/day.js"
import emailSearch from '@/components/email-search/index.vue'
import allEmailSearch from '@/components/all-email-search/index.vue'
import {useEmailStore} from '@/store/email.js'
import {useSendStore} from '@/store/send.js'
import {cvtR2Url} from "@/utils/convert.js";
import ThemeWidgetSlot from '@/theme/ThemeWidgetSlot.vue';

const {t} = useI18n();
const route = useRoute();
const settingStore = useSettingStore();
const userStore = useUserStore();
const uiStore = useUiStore();
const emailStore = useEmailStore()
const sendStore = useSendStore()
const logoutLoading = ref(false)
const userDropdownRef = ref(null)
const userCardVisible = ref(false)
const outsidePointerEvents = ['mousedown', 'pointerup', 'mouseup', 'click', 'pointercancel']
let blockOutsideClick = false
let blockOutsideTimer = null
const inboxSearchOptions = computed(() => [
  {label: t('subject'), type: 'subject'},
  {label: t('searchSummaryContent'), type: 'content'},
  {label: t('sender'), type: 'sender'},
  {label: t('searchSenderAddress'), type: 'senderAddress'},
])
const sentSearchOptions = computed(() => [
  {label: t('subject'), type: 'subject'},
  {label: t('searchSummaryContent'), type: 'content'},
  {label: t('searchRecipientAddress'), type: 'recipientAddress'},
])
const accountPanelShow = computed(() => uiStore.accountShow && hasPerm('account:query'))
const showInboxSearch = computed(() =>
  route.meta.name === 'email' || isMailboxDetail('inbox')
)
const showSentSearch = computed(() =>
  route.meta.name === 'send' || isMailboxDetail('sent')
)
const showAllMailSearch = computed(() =>
  route.meta.name === 'all-email' || isMailboxDetail('all-mail')
)

function isMailboxDetail(mailbox) {
  return route.meta.name === 'content' && route.params.mailbox === mailbox
}

function returnToList(listName) {
  if (route.meta.name !== 'content') return
  router.push({name: listName})
}

const accountCount = computed(() => {
  return userStore.user.role.accountCount
})

const avatarLoadError = ref(false)
const userAvatarUrl = computed(() => {
  return userStore.user.avatar ? cvtR2Url(userStore.user.avatar) : ''
})
watch(userAvatarUrl, () => {
  avatarLoadError.value = false
})

const sendType = computed(() => {

  if (settingStore.settings.send === 1) {
    return t('disabled')
  }

  if (!hasPerm('email:send')) {
    return t('unauthorized')
  }

  if (userStore.user.role.sendType === 'ban') {
    return t('sendBanned')
  }

  if (userStore.user.role.sendType === 'internal') {
    return t('sendInternal')
  }

  if (!userStore.user.role.sendCount) {
    return t('unlimited')
  }

  if (userStore.user.role.sendType === 'day') {
    return t('daily')
  }

  if (userStore.user.role.sendType === 'count') {
    return t('total')
  }
})

const sendCount = computed(() => {


  if (!hasPerm('email:send')) {
    return null
  }

  if (userStore.user.role.sendType === 'ban') {
    return null
  }

  if (userStore.user.role.sendType === 'internal') {
    return null
  }

  if (!userStore.user.role.sendCount) {
    return null
  }

  if (settingStore.settings.send === 1) {
    return null
  }

  return userStore.user.sendCount + '/' + userStore.user.role.sendCount
})

const sendQuotaPercent = computed(() => {
  if (!sendCount.value) return null
  const limit = Number(userStore.user.role.sendCount || 0)
  if (!limit) return null
  return Math.min(100, Math.max(0, Math.round((Number(userStore.user.sendCount || 0) / limit) * 100)))
})

const sendStatusTone = computed(() => {
  if (
    settingStore.settings.send === 1 ||
    !hasPerm('email:send') ||
    userStore.user.role.sendType === 'ban'
  ) {
    return 'muted'
  }
  return 'accent'
})

function cleanQuotaLabel(label) {
  return String(label || '').replace(/[:：\s]+$/g, '')
}

async function copyEmail(email) {
  try {
    await navigator.clipboard.writeText(email);
    ElMessage({
      message: t('copySuccessMsg'),
      type: 'success',
      plain: true,
    })
  } catch (err) {
    console.error(`${t('copyFailMsg')}:`, err);
    ElMessage({
      message: t('copyFailMsg'),
      type: 'error',
      plain: true,
    })
  }
}

function changeLang(lang) {
  setExtend(lang === 'en' ? 'en' : 'zh-cn')
  settingStore.lang = lang
}

function openSend() {
  uiStore.writerRef.open()
}

function changeAside() {
  uiStore.asideShow = !uiStore.asideShow
}

function clickLogout() {
  logoutLoading.value = true
  logout().then(() => {
    clearLocalPush()
    localStorage.removeItem("token")
    router.replace('/login')
  }).finally(() => {
    logoutLoading.value = false
  })
}

function formatName(email) {
  return email[0]?.toUpperCase() || ''
}

function isInsideUserCard(target) {
  const element = target instanceof Element ? target : target?.parentElement
  if (!(element instanceof Element)) return false
  if (userDropdownRef.value?.$el?.contains(element)) return true
  return !!element.closest('.detail-dropdown')
}

function handleUserCardPointerDown(event) {
  blockOutsideClick = userCardVisible.value && !isInsideUserCard(event.target)
  if (!blockOutsideClick) return

  if (blockOutsideTimer) {
    window.clearTimeout(blockOutsideTimer)
  }
  blockOutsideTimer = window.setTimeout(() => {
    blockOutsideClick = false
    blockOutsideTimer = null
  }, 400)

  event.preventDefault()
  event.stopPropagation()
  userDropdownRef.value?.handleClose()
}

function handleUserCardPointerEvent(event) {
  if (!blockOutsideClick) return
  event.preventDefault()
  event.stopPropagation()
  if (event.type === 'click' || event.type === 'pointerup' || event.type === 'pointercancel') {
    setTimeout(() => {
      blockOutsideClick = false
      if (blockOutsideTimer) {
        window.clearTimeout(blockOutsideTimer)
        blockOutsideTimer = null
      }
    })
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleUserCardPointerDown, true)
  outsidePointerEvents.forEach(type => {
    document.addEventListener(type, handleUserCardPointerEvent, true)
  })
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleUserCardPointerDown, true)
  outsidePointerEvents.forEach(type => {
    document.removeEventListener(type, handleUserCardPointerEvent, true)
  })
})

</script>
<style>
.detail-dropdown {
  color: var(--el-text-color-primary) !important;
}

.detail-dropdown.el-popper.is-pure {
  border-radius: 16px;
  border: 1px solid var(--light-border-color);
  box-shadow: 0 18px 40px -12px rgba(15, 23, 42, 0.16);
}
</style>
<style lang="scss" scoped>

.user-details {
  width: 264px;
  padding: 4px 6px;
  font-size: 14px;
  display: grid;
  grid-template-columns: 1fr;
  justify-items: center;

  .user-name {
    font-weight: 700;
    font-size: 15px;
    margin-top: 10px;
    padding-left: 16px;
    padding-right: 16px;
    width: 100%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    text-align: center;
  }

  .detail-user-type {
    margin-top: 8px;
  }

  .action-info {
    width: calc(100% - 16px);
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 14px;

    .action-tile {
      min-width: 0;
      padding: 10px 10px 11px;
      border-radius: 12px;
      background: var(--extra-light-fill);
      border: 1px solid var(--light-border-color);
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 7px;
      text-align: left;
    }

    .tile-head {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }

    .tile-icon {
      width: 22px;
      height: 22px;
      border-radius: 7px;
      background: rgba(var(--accent-rgb), 0.12);
      color: var(--accent-active-text);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .action-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--secondary-text-color);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .tile-body {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding-left: 2px;
    }

    .tile-metric-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 4px;
      min-width: 0;
    }

    .action-num {
      font-size: 14px;
      font-weight: 700;
      line-height: 1.2;
      color: var(--el-text-color-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .tile-sub {
      font-size: 11px;
      color: var(--secondary-text-color);
      white-space: nowrap;
      flex-shrink: 0;
    }

    .tile-status {
      font-size: 14px;
      font-weight: 700;
      line-height: 1.25;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;

      &.is-accent {
        color: var(--accent-active-text);
      }

      &.is-muted {
        color: var(--secondary-text-color);
      }
    }

    .tile-progress {
      width: 100%;
      height: 4px;
      border-radius: 999px;
      background: rgba(var(--accent-rgb), 0.14);
      overflow: hidden;
    }

    .tile-progress-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--el-color-primary);
      transition: width 240ms ease;
    }
  }

  .detail-email {
    margin-top: 3px;
    padding: 0 16px;
    max-width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    font-size: 12.5px;
    color: var(--regular-text-color);
    cursor: pointer;

    .detail-email-text {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    .detail-email-copy {
      flex-shrink: 0;
      opacity: 0.65;
      transition: opacity 0.15s ease;
    }

    &:hover {
      color: var(--el-color-primary);

      .detail-email-copy {
        opacity: 1;
      }
    }
  }

  .logout {
    margin-top: 12px;
    width: 100%;
    padding: 0 8px 8px;

    .el-button {
      border-radius: 10px;
      height: 36px;
      width: 100%;
      font-weight: 600;
      border: none;
      background: var(--dovailo-grad);
    }
  }

  .details-avatar {
    margin-top: 16px;
    height: 52px;
    width: 52px;
    background: rgba(var(--accent-rgb), 0.14);
    color: var(--el-color-primary);
    border: 1.5px solid rgba(var(--accent-rgb), 0.28);
    font-size: 20px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    overflow: hidden;
  }

  .avatar-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}


.header {
  text-align: right;
  font-size: 12px;
  display: grid;
  height: 100%;
  gap: 10px;
  grid-template-columns: auto 1fr;
  position: relative;
}

@media (max-width: 767px) {
  .header {
    display: flex;
    align-items: center;
  }

  .header-btn {
    flex: 1;
    padding-left: 14px;
  }

  .breadcrumb-item {
    font-size: 17px;
    font-weight: 700;
  }

  .toolbar {
    padding-left: 5px;
    flex-shrink: 0;
  }
}

.writer-box {
  display: none;

  @media (max-width: 767px) {
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-left: 0;
    flex-shrink: 0;

    .writer {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      padding: 0;
      border: none;
      background: transparent;
      box-shadow: none;
      --el-button-bg-color: transparent;
      --el-button-border-color: transparent;
      --el-button-hover-bg-color: var(--base-fill);
      --el-button-hover-border-color: transparent;
      --el-button-active-bg-color: var(--base-fill);
      --el-button-active-border-color: transparent;
      --el-button-outline-color: transparent;
    }
  }
}

.header-btn {
  display: inline-flex;
  align-items: center;
  height: 100%;
  min-width: 0;
}

.breadcrumb-item {
  font-weight: 600;
  font-size: 15px;
  letter-spacing: -0.01em;
  color: var(--el-text-color-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.toolbar {
  display: flex;
  justify-content: end;
  align-items: center;
  gap: 15px;
  @media (max-width: 767px) {
    gap: 10px;
  }

  .icon-item {
    align-self: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 0.2s ease;
  }

  .icon-item:hover {
    background: var(--base-fill);
  }

  .avatar {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 3px 4px 3px 3px;
    border-radius: 12px;
    cursor: pointer;
    transition: background-color 0.2s ease;

    &:hover {
      background: var(--base-fill);
    }

    .avatar-text {
      box-sizing: border-box;
      background: rgba(var(--accent-rgb), 0.14);
      color: var(--el-color-primary);
      font-weight: 700;
      font-size: 13.5px;
      height: 34px;
      width: 34px;
      display: flex;
      justify-content: center;
      align-items: center;
      border-radius: 50%;
      border: 1.5px solid rgba(var(--accent-rgb), 0.28);
      overflow: hidden;

      .avatar-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
    }

    .setting-icon {
      position: relative;
      top: 0;
      margin-right: 6px;
      color: var(--regular-text-color);
    }
  }

}

.el-tooltip__trigger:first-child:focus-visible {
  outline: unset;
}
</style>

<style lang="scss">
@media (max-width: 767px) {
  html:not([data-theme-mobile-drawer="true"]) .header .mobile-hide-hamburger {
    display: none !important;
  }
}
</style>
