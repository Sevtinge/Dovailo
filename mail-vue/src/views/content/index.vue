<template>
  <div class="box">
    <div class="header-actions">
      <span class="action-btn back-btn" @click="handleBack">
        <Icon class="icon" icon="material-symbols-light:arrow-back-ios-new" width="20" height="20"/>
      </span>
      <div class="header-actions-group">
        <el-tooltip v-if="emailStore.contentData.showRestore" effect="dark" :content="$t('restore')">
          <span class="action-btn" @click="handleRestore">
            <Icon class="icon" icon="fluent:arrow-undo-20-regular" width="20" height="20"/>
          </span>
        </el-tooltip>
        <el-tooltip effect="dark" :content="emailStore.contentData.delType === 'trash' ? $t('permanentDelete') : $t('delete')">
          <span v-perm="'email:delete'" class="action-btn" @click="handleDelete">
            <Icon class="icon" icon="uiw:delete" width="16" height="16"/>
          </span>
        </el-tooltip>
        <span class="star action-btn" v-if="emailStore.contentData.showStar" @click="changeStar">
          <Icon class="icon" v-if="email.isStar" icon="fluent-color:star-16" width="20" height="20"/>
          <Icon class="icon" v-else icon="solar:star-line-duotone" width="18.5" height="18.5"/>
        </span>
        <span class="action-btn" v-if="emailStore.contentData.showReply" v-perm="'email:send'" @click="openReply">
          <Icon class="icon" icon="fluent-mdl2:reply" width="19" height="19" />
        </span>
        <span class="action-btn" v-if="emailStore.contentData.showReply" v-perm="'email:send'" @click="openForward">
          <Icon class="icon" icon="iconoir:arrow-up-right" width="20" height="20" />
        </span>
        <el-tooltip effect="dark" :content="$t('viewRawEmail')">
          <span class="action-btn" @click="openRawEmail">
            <Icon class="icon" icon="fluent:code-20-regular" width="20" height="20" />
          </span>
        </el-tooltip>
        <el-tooltip effect="dark" :content="$t('downloadEmail')">
          <span class="action-btn" :class="{ 'is-disabled': downloadLoading }" @click="handleDownloadEmail">
            <Icon class="icon" icon="system-uicons:push-down" width="20" height="20" />
          </span>
        </el-tooltip>
      </div>
    </div>
    <div></div>
    <el-scrollbar class="scrollbar">
      <div class="container">
        <div class="email-title">
          {{ email.subject }}
        </div>
        <div class="content">
          <div class="email-info">
            <div class="address-meta">
              <div class="send"><span class="send-source">{{$t('from')}}</span>
                <div class="send-name" ref="sendNameRef" :class="{ 'is-wrapped': senderWrapped }">
                  <span class="send-name-title">{{ email.name }}</span>
                  <span class="send-email"><{{ email.sendEmail }}></span>
                  <span class="sent-via" v-if="sentViaEmail">
                    <el-tooltip effect="dark" :content="$t('sentVia', { email: sentViaEmail })">
                      <span>
                        <el-tag size="small" disable-transitions>{{ $t('sentViaTag') }}</el-tag>
                      </span>
                    </el-tooltip>
                  </span>
                </div>
              </div>
              <div class="receive"><span class="source">{{$t('recipient')}}</span><span class="receive-email">{{  formateReceive(email.recipient) }}</span></div>
              <div class="receive" v-if="ccText"><span class="source">{{$t('cc')}}</span><span class="receive-email">{{ ccText }}</span></div>
              <div class="date">
                <div>{{ formatDetailDate(email.createTime) }}</div>
              </div>
            </div>
            <el-alert v-if="email.status === 3" :closable="false" :title="toMessage(email.message)" class="email-msg" type="error" show-icon />
            <el-alert v-if="email.status === 4" :closable="false" :title="$t('complained')" class="email-msg" type="warning" show-icon />
            <el-alert v-if="email.status === 5" :closable="false" :title="$t('delayed')" class="email-msg" type="warning" show-icon />
            <div v-if="showAiToolbar" class="ai-toolbar">
              <el-button size="small" :loading="aiSummaryLoading" @click="handleAiSummarize">
                <Icon v-if="!aiSummaryLoading" icon="fluent:sparkle-20-regular" width="16" height="16" style="margin-right: 4px" />
                {{ $t('aiSummarize') }}
              </el-button>
              <el-dropdown split-button trigger="click" size="small" :disabled="aiTranslateLoading" @click="handleAiTranslate(aiTargetLang)" @command="handleAiTranslate">
                <span class="ai-btn-inner">
                  <Icon v-if="!aiTranslateLoading" icon="fluent:translate-20-regular" width="16" height="16" style="margin-right: 4px" />
                  {{ aiTranslateLoading ? $t('aiTranslating') : $t('aiTranslate') }}
                </span>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-for="lang in aiLangOptions" :key="lang.code" :command="lang.code">
                      {{ lang.label }}
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
            <div v-if="showForeignBanner" class="foreign-lang-banner">
              <div class="foreign-lang-left">
                <Icon icon="fluent:translate-20-filled" width="17" height="17" class="foreign-lang-icon" />
                <span class="foreign-lang-text">
                  {{ $t('aiForeignEmailHint', { lang: detectedLangLabel }) }}
                </span>
              </div>
              <div class="foreign-lang-actions">
                <el-button size="small" type="primary" :loading="aiTranslateLoading" @click="handleAiTranslate(foreignLangInfo.targetLang)">
                  {{ $t('aiClickToTranslate') }}
                </el-button>
                <Icon class="foreign-lang-close" icon="material-symbols-light:close-rounded" width="18" height="18" @click="foreignBannerDismissed = true" />
              </div>
            </div>
            <div v-if="aiSummaryResult" class="ai-result-card">
              <div class="ai-result-header">
                <div class="ai-result-title">
                  <Icon icon="fluent:sparkle-20-filled" width="16" height="16" />
                  <span>{{ $t('aiSummaryTitle') }}</span>
                  <el-tag size="small" effect="plain" disable-transitions>{{ formatAiProvider(aiSummaryResult.provider) }}</el-tag>
                </div>
                <div class="ai-result-actions">
                  <el-button size="small" text @click="copyAiText(aiSummaryResult.summary)">{{ $t('copy') }}</el-button>
                  <el-button size="small" text @click="aiSummaryResult = null">{{ $t('close') }}</el-button>
                </div>
              </div>
              <div class="ai-result-body">{{ aiSummaryResult.summary }}</div>
            </div>
            <div v-if="aiTranslateResult" class="ai-result-card">
              <div class="ai-result-header">
                <div class="ai-result-title">
                  <Icon icon="fluent:translate-20-filled" width="16" height="16" />
                  <span>{{ $t('aiTranslationTitle') }} ({{ getLangLabel(aiTranslateResult.targetLang) }})</span>
                  <el-tag size="small" effect="plain" disable-transitions>{{ formatAiProvider(aiTranslateResult.provider) }}</el-tag>
                </div>
                <div class="ai-result-actions">
                  <el-button size="small" text @click="copyAiText(`${aiTranslateResult.translatedSubject}\n\n${aiTranslateResult.translatedContent}`)">{{ $t('copy') }}</el-button>
                  <el-button size="small" text @click="aiTranslateResult = null">{{ $t('close') }}</el-button>
                </div>
              </div>
              <div v-if="aiTranslateResult.translatedSubject" class="ai-translated-subject">{{ aiTranslateResult.translatedSubject }}</div>
              <div class="ai-result-body">{{ aiTranslateResult.translatedContent }}</div>
            </div>
          </div>
          <el-scrollbar class="htm-scrollbar" :class="!email.attList?.length ? 'bottom-distance' : ''">
            <ShadowHtml class="shadow-html" :class="{ 'is-light-compat': emailLightCompat }" :html="formatImage(email.content)" :dark="emailDarkMode" :force-white="emailLightCompat" v-if="email.content" />
            <pre v-else class="email-text" :class="{ 'is-light-compat': emailLightCompat }">{{email.text}}</pre>
          </el-scrollbar>
          <div class="att" v-if="email.attList?.length > 0">
            <div class="att-title">
              <span>{{$t('attachments')}}</span>
              <span>{{$t('attCount',{total: email.attList.length})}}</span>
            </div>
            <div class="att-box">

              <div class="att-item" v-for="att in email.attList" :key="att.attId">
                <div class="att-icon" @click="showImage(att.key)">
                  <Icon v-bind="getIconByName(att.filename)" />
                </div>
                <div class="att-name" @click="showImage(att.key)">
                  {{ att.filename }}
                </div>
                <div class="att-size">{{ formatBytes(att.size) }}</div>
                <div class="opt-icon att-icon">
                  <Icon v-if="isImage(att.filename)" icon="hugeicons:view" width="22" height="22" @click="showImage(att.key)"/>
                  <a :href="cvtR2Url(att.key)" download>
                    <Icon icon="system-uicons:push-down" width="22" height="22"/>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-scrollbar>
    <el-image-viewer
        v-if="showPreview"
        :url-list="srcList"
        show-progress
        @close="showPreview = false"
    />
    <el-dialog
        v-model="rawEmailVisible"
        :title="$t('rawEmailTitle')"
        width="min(860px, 94vw)"
        align-center
        class="raw-email-dialog"
    >
      <div v-loading="rawEmailLoading" class="raw-email-body">
        <div v-if="rawEmailData" class="raw-meta-grid">
          <div class="raw-meta-row" v-if="rawEmailData.messageId">
            <span class="raw-meta-label">Message-ID</span>
            <code class="raw-meta-val">{{ rawEmailData.messageId }}</code>
          </div>
          <div class="raw-meta-row">
            <span class="raw-meta-label">{{ $t('from') }}</span>
            <span class="raw-meta-val">{{ rawEmailData.from }}</span>
          </div>
          <div class="raw-meta-row">
            <span class="raw-meta-label">{{ $t('recipient') }}</span>
            <span class="raw-meta-val">{{ rawEmailData.to }}</span>
          </div>
          <div class="raw-meta-row">
            <span class="raw-meta-label">{{ $t('rawAuthLabel') }}</span>
            <div class="raw-auth-tags">
              <template v-if="rawEmailData.hasOriginalHeaders">
                <el-tag size="small" :type="authTagType(rawEmailData.authResults?.spf)" disable-transitions>
                  SPF: {{ formatAuthStatus(rawEmailData.authResults?.spf) }}
                </el-tag>
                <el-tag size="small" :type="authTagType(rawEmailData.authResults?.dkim)" disable-transitions>
                  DKIM: {{ formatAuthStatus(rawEmailData.authResults?.dkim) }}
                </el-tag>
                <el-tag size="small" :type="authTagType(rawEmailData.authResults?.dmarc)" disable-transitions>
                  DMARC: {{ formatAuthStatus(rawEmailData.authResults?.dmarc) }}
                </el-tag>
              </template>
              <span v-else class="raw-reconstructed-tip">{{ $t('rawReconstructedTip') }}</span>
            </div>
          </div>
        </div>
        <div class="raw-toolbar">
          <el-radio-group v-model="rawViewMode" size="small">
            <el-radio-button value="full">{{ $t('rawModeFull') }}</el-radio-button>
            <el-radio-button value="headers">{{ $t('rawModeHeaders') }}</el-radio-button>
          </el-radio-group>
          <div class="raw-toolbar-actions">
            <el-button size="small" :disabled="!displayedRawSource" @click="copyAiText(displayedRawSource)">
              {{ $t('rawCopySource') }}
            </el-button>
            <el-button size="small" type="primary" :loading="downloadLoading" @click="handleDownloadEmail">
              {{ $t('downloadEmail') }}
            </el-button>
          </div>
        </div>
        <pre class="raw-source-pre">{{ displayedRawSource }}</pre>
      </div>
    </el-dialog>
  </div>
</template>
<script setup>
import ShadowHtml from '@/components/shadow-html/index.vue'
import {computed, reactive, ref, watch, onMounted, onUnmounted, nextTick} from "vue";
import {useRouter} from 'vue-router'
import {ElMessage, ElMessageBox} from 'element-plus'
import {emailDelete, emailPermanentDelete, emailRead, emailRestore, emailAiSummarize, emailAiTranslate, emailRaw, emailDownload} from "@/request/email.js";
import {Icon} from "@iconify/vue";
import {useEmailStore} from "@/store/email.js";
import {useUnreadStore} from "@/store/unread.js";
import {useAccountStore} from "@/store/account.js";
import {formatDetailDate} from "@/utils/day.js";
import {starAdd, starCancel} from "@/request/star.js";
import {getExtName, formatBytes} from "@/utils/file-utils.js";
import {cvtR2Url,toOssDomain} from "@/utils/convert.js";
import {getIconByName} from "@/utils/icon-utils.js";
import {useSettingStore} from "@/store/setting.js";
import {allEmailDelete} from "@/request/all-email.js";
import {useUiStore} from "@/store/ui.js";
import {useI18n} from "vue-i18n";
import {EmailUnreadEnum} from "@/enums/email-enum.js";
import {detectForeignEmail} from "@/utils/lang-detect.js";
const { t, locale } = useI18n()

const uiStore = useUiStore();
const settingStore = useSettingStore();
const accountStore = useAccountStore();
const emailStore = useEmailStore();
const unreadStore = useUnreadStore();
const router = useRouter()
const sendNameRef = ref(null)
const senderWrapped = ref(false)
let senderResizeObserver = null

const showPreview = ref(false)
const srcList = reactive([])


const email = computed(() => emailStore.contentData.email || {
  emailId: 0,
  attList: [],
  content: '',
  text: '',
  recipient: '[]',
})

const ccText = computed(() => formateReceive(email.value.cc))

const sentViaEmail = computed(() => {
  const raw = String(email.value.senderEmail || '').trim()
  if (!raw) return ''
  const matched = raw.match(/<([^>]+)>/)
  const address = (matched ? matched[1] : raw).trim()
  if (!address || address.toLowerCase() === String(email.value.sendEmail || '').trim().toLowerCase()) return ''
  return address
})

watch(() => accountStore.currentAccountId, () => {
  handleBack()
})

let readRequesting = false

function contentWidth(el) {
  const range = document.createRange()
  range.selectNodeContents(el)
  const width = range.getBoundingClientRect().width
  range.detach()
  return width
}

function updateSenderWrap() {
  const root = sendNameRef.value
  if (!root) return
  const name = root.querySelector('.send-name-title')
  const mail = root.querySelector('.send-email')
  const tag = root.querySelector('.sent-via')
  if (!name || !mail) {
    senderWrapped.value = false
    return
  }
  const gap = 6
  let need = contentWidth(name) + gap + contentWidth(mail)
  if (tag) need += gap + contentWidth(tag)
  senderWrapped.value = need > root.clientWidth + 0.5
}


function tryMarkRead() {
  if (!emailStore.contentData.showUnread || readRequesting) return
  const current = email.value
  if (!current?.emailId || current.unread !== EmailUnreadEnum.UNREAD) return

  // 等详情数据就绪（detailMap 已写入，或正文已有内容）再标已读
  const full = emailStore.detailMap[current.emailId]
  const detailReady = !!full || !!(current.content || current.text)
  if (!detailReady) return

  readRequesting = true
  const emailId = current.emailId
  current.unread = EmailUnreadEnum.READ
  if (emailStore.detailMap[emailId]) {
    emailStore.detailMap[emailId].unread = EmailUnreadEnum.READ
  }
  emailStore.markListRead(emailId)
  emailRead([emailId]).finally(() => {
    readRequesting = false
    unreadStore.scheduleRefresh()
  })
}

watch(
  () => [
    email.value?.emailId,
    email.value?.content,
    email.value?.text,
    emailStore.detailMap[email.value?.emailId]
  ],
  () => tryMarkRead(),
  { flush: 'post' }
)

watch(
  () => [email.value?.name, email.value?.sendEmail, sentViaEmail.value],
  () => nextTick(updateSenderWrap)
)

onMounted(() => {
  tryMarkRead()
  window.addEventListener('keydown', handleKeyDown);
  senderResizeObserver = new ResizeObserver(() => updateSenderWrap())
  if (sendNameRef.value) senderResizeObserver.observe(sendNameRef.value)
  nextTick(updateSenderWrap)
})

onUnmounted(() => {
  emailStore.contentData.showUnread = false;
  readRequesting = false
  window.removeEventListener('keydown', handleKeyDown);
  senderResizeObserver?.disconnect()
})

function handleKeyDown(event) {
  if (event.key !== 'Escape') return;
  if (showPreview.value || rawEmailVisible.value) return;
  if (document.querySelector('.el-message-box')) return;
  const writeBox = document.querySelector('.write-box');
  if (writeBox && writeBox.offsetParent !== null) return;
  handleBack();
}

function openReply() {
  uiStore.writerRef.openReply(email.value)
}

function openForward() {
  uiStore.writerRef.openForward(email.value)
}

function toMessage(message) {
  return  message ? JSON.parse(message).message : '';
}

function formatImage(content) {
  content = content || '';
  const domain = settingStore.settings.r2Domain;
  return  content.replace(/{{domain}}/g, toOssDomain(domain) + '/');
}

function showImage(key) {
  if (!isImage(key)) return;
  const url = cvtR2Url(key)
  srcList.length = 0
  srcList.push(url)
  showPreview.value = true
}

function isImage(filename) {
  return ['png', 'jpg', 'jpeg', 'bmp', 'gif','jfif'].includes(getExtName(filename))
}

function formateReceive(recipient) {
  if (!recipient) return ''
  recipient = JSON.parse(recipient)
  return recipient.map(item => item.address).join(', ')
}

function changeStar() {
  if (email.value.isStar) {
    email.value.isStar = 0;
    starCancel(email.value.emailId).then(() => {
      email.value.isStar = 0;
      emailStore.cancelStarEmailId = email.value.emailId
      setTimeout(() => emailStore.cancelStarEmailId = 0)
      emailStore.starScroll?.deleteEmail([email.value.emailId])
    }).catch((e) => {
      console.error(e)
      email.value.isStar = 1;
    })
  } else {
    email.value.isStar = 1;
    starAdd(email.value.emailId).then(() => {
      email.value.isStar = 1;
      emailStore.addStarEmailId = email.value.emailId
      setTimeout(() => emailStore.addStarEmailId = 0)
      emailStore.starScroll?.addItem(email.value)
    }).catch((e) => {
      console.error(e)
      email.value.isStar = 0;
    })
  }
}

const emailDarkMode = computed(() => uiStore.dark && !uiStore.darkEmailCompat)
const emailLightCompat = computed(() => Boolean(uiStore.darkEmailCompat))

const aiLangOptions = [
  { code: 'zh-CN', label: '简体中文' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' }
]

const aiSummaryLoading = ref(false)
const aiTranslateLoading = ref(false)
const aiSummaryResult = ref(null)
const aiTranslateResult = ref(null)
const aiTargetLang = ref(locale.value === 'en' ? 'en' : 'zh-CN')
const foreignBannerDismissed = ref(false)
const rawEmailVisible = ref(false)
const rawEmailLoading = ref(false)
const rawEmailData = ref(null)
const rawViewMode = ref('full')
const downloadLoading = ref(false)

const displayedRawSource = computed(() => {
  if (!rawEmailData.value) return ''
  return rawViewMode.value === 'headers'
    ? (rawEmailData.value.rawHeaders || '')
    : (rawEmailData.value.rawEml || '')
})

const showAiToolbar = computed(() => Boolean(email.value?.emailId && settingStore.settings.aiAssistantEnabled))

const foreignLangInfo = computed(() => {
  if (!showAiToolbar.value) return null
  return detectForeignEmail(email.value, locale.value)
})

const detectedLangLabel = computed(() => {
  const code = foreignLangInfo.value?.code
  if (!code) return ''
  const key = `langName_${code}`
  const translated = t(key)
  return translated === key ? code.toUpperCase() : translated
})

const showForeignBanner = computed(() =>
  Boolean(foreignLangInfo.value && !aiTranslateResult.value && !foreignBannerDismissed.value)
)

watch(() => email.value?.emailId, () => {
  aiSummaryResult.value = null
  aiTranslateResult.value = null
  foreignBannerDismissed.value = false
  rawEmailVisible.value = false
  rawEmailData.value = null
})

function authTagType(status) {
  if (status === 'pass') return 'success'
  if (status === 'fail' || status === 'permerror') return 'danger'
  if (status === 'softfail' || status === 'temperror') return 'warning'
  return 'info'
}

function formatAuthStatus(status) {
  return status ? String(status).toUpperCase() : '—'
}

async function openRawEmail() {
  const id = email.value?.emailId
  if (!id) return
  rawEmailVisible.value = true
  rawViewMode.value = 'full'
  if (rawEmailData.value?.emailId === id) return
  rawEmailLoading.value = true
  try {
    rawEmailData.value = await emailRaw(id)
  } finally {
    rawEmailLoading.value = false
  }
}

async function handleDownloadEmail() {
  const id = email.value?.emailId
  if (!id || downloadLoading.value) return
  downloadLoading.value = true
  try {
    const fallback = `${(email.value.subject || `email-${id}`).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || `email-${id}`}.eml`
    await emailDownload(id, fallback)
  } catch (e) {
    ElMessage({
      message: e?.message || t('downloadEmailFail'),
      type: 'error',
      plain: true
    })
  } finally {
    downloadLoading.value = false
  }
}

function formatAiProvider(provider) {
  return provider === 'openai' ? t('aiProviderThirdPartyShort') : 'Workers AI'
}

function getLangLabel(code) {
  return aiLangOptions.find(item => item.code === code)?.label || code
}

async function handleAiSummarize() {
  if (!email.value?.emailId || aiSummaryLoading.value) return
  aiSummaryLoading.value = true
  try {
    const lang = locale.value === 'en' ? 'en' : 'zh'
    aiSummaryResult.value = await emailAiSummarize(email.value.emailId, lang)
  } finally {
    aiSummaryLoading.value = false
  }
}

async function handleAiTranslate(targetLang) {
  if (!email.value?.emailId || aiTranslateLoading.value) return
  const lang = targetLang || aiTargetLang.value
  aiTargetLang.value = lang
  aiTranslateLoading.value = true
  try {
    aiTranslateResult.value = await emailAiTranslate(email.value.emailId, lang)
  } finally {
    aiTranslateLoading.value = false
  }
}

async function copyAiText(text) {
  try {
    await navigator.clipboard.writeText(text || '')
    ElMessage({
      message: t('copySuccessMsg'),
      type: 'success',
      plain: true
    })
  } catch {
    ElMessage({
      message: t('copyFailMsg'),
      type: 'error',
      plain: true
    })
  }
}

const handleBack = () => {
  router.back()
}

const handleRestore = () => {
  const id = email.value.emailId
  emailRestore([id]).then(() => {
    ElMessage({
      message: t('restoreSuccessMsg'),
      type: 'success',
      plain: true,
    })
    emailStore.trashScroll?.deleteEmail?.([id])
    emailStore.emailScroll?.refreshList?.()
    emailStore.sendScroll?.refreshList?.()
    emailStore.starScroll?.refreshList?.()
    unreadStore.scheduleRefresh()
    router.back()
  })
}

const handleDelete = () => {
  const delType = emailStore.contentData.delType
  const confirmText = delType === 'trash'
    ? t('delOneTrashConfirm')
    : (delType === 'logic' ? t('moveToTrashConfirm') : t('delEmailConfirm'))

  ElMessageBox.confirm(confirmText, {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning'
  }).then(() => {
    const id = email.value.emailId
    if (delType === 'logic') {
      emailDelete(id).then(() => {
        ElMessage({
          message: t('movedToTrashMsg'),
          type: 'success',
          plain: true,
        })
        emailStore.deleteIds = [id]
        nextTick(() => emailStore.trashScroll?.refreshList?.())
        unreadStore.scheduleRefresh()
      })
    } else if (delType === 'trash') {
      emailPermanentDelete(id).then(() => {
        ElMessage({
          message: t('permanentDelSuccessMsg'),
          type: 'success',
          plain: true,
        })
        emailStore.deleteIds = [id]
      })
    } else {
      allEmailDelete(id).then(() => {
        ElMessage({
          message: t('delSuccessMsg'),
          type: 'success',
          plain: true,
        })
        emailStore.deleteIds = [id]
      })
    }

    router.back()
  })
}
</script>
<style scoped lang="scss">
.box {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.header-actions {
  flex-shrink: 0;
  padding: 5px 12px;
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: var(--header-actions-border);
  font-size: 18px;

  .header-actions-group {
    display: flex;
    align-items: center;
    gap: 6px;
    overflow-x: auto;
    scrollbar-width: none;
    &::-webkit-scrollbar {
      display: none;
    }
    @media (max-width: 767px) {
      margin-left: auto;
      gap: 2px;
    }
  }

  .action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 9px;
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 0.15s ease, transform 0.12s ease;

    &:hover {
      background: var(--base-fill);
    }

    &:active {
      background: var(--base-fill);
      transform: scale(0.92);
    }

    &.is-disabled {
      opacity: 0.45;
      pointer-events: none;
    }

    @media (max-width: 767px) {
      width: 36px;
      height: 36px;
    }
  }

  .star {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .icon {
    cursor: pointer;
  }
}


.scrollbar {
  flex: 1;
  min-height: 0;
  width: 100%;
}

.container {
  font-size: 14px;
  padding: 12px 20px calc(24px + var(--safe-bottom));
  @media (max-width: 1023px) {
    padding: 10px 14px calc(28px + var(--safe-bottom));
  }

  .email-title {
    font-size: 20px;
    font-weight: bold;
    margin-bottom: 10px;
    line-height: 1.35;
    word-break: break-word;
    @media (max-width: 767px) {
      font-size: 18px;
    }
  }

  .htm-scrollbar {
  }

  .content {
    display: flex;
    flex-direction: column;

    .att {
      margin-top: 30px;
      margin-bottom: 30px;
      border: 1px solid var(--light-border-color);
      padding: 14px;
      border-radius: 6px;
      width: fit-content;
      .att-box {
        min-width: min(410px,calc(100vw - 60px));
        max-width: 600px;
        display: grid;
        gap: 12px;
        grid-template-rows: 1fr;
      }

      .att-title {
        margin-bottom: 8px;
        display: flex;
        justify-content: space-between;
        span:first-child {
          font-weight: bold;
        }
      }

      .att-item {
        cursor: pointer;
        div {
          align-self: center;
        }
        background: var(--light-ill);
        padding: 5px 7px;
        border-radius: 4px;
        align-self: start;
        display: grid;
        grid-template-columns: auto 1fr auto auto;
        .att-icon {
          display: grid;
        }

        .att-size {
          color: var(--secondary-text-color);
        }

        .att-name {
          margin-left: 8px;
          margin-right: 8px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          word-break: break-all;
        }

        .att-image {
          width: 60px;
          height: 60px;
          object-fit: contain;
        }

        .opt-icon {
          padding-left: 10px;
          color: var(--secondary-text-color);
          align-items: center;
          display: flex;
          gap: 8px;
          cursor: pointer;
          a {
            color: var(--secondary-text-color);
            align-items: center;
            display: flex;
          }
        }
      }
    }

    .email-info {

      border-bottom: 1px solid var(--light-border-color);
      margin-bottom: 20px;
      padding-bottom: 8px;
      @media (max-width: 1024px) {
        margin-bottom: 15px;
      }
      .date {
        color: var(--regular-text-color);
        margin-bottom: 6px;
      }

      .email-msg {
        max-width: 400px;
        width: fit-content;
        margin-bottom: 15px;
      }

      .address-meta {
        display: grid;
        grid-template-columns: max-content minmax(0, 1fr);
        column-gap: 10px;
        row-gap: 6px;
        align-items: baseline;
      }

      .send,
      .receive {
        display: contents;
      }

      .send {
        .send-name {
          color: var(--regular-text-color);
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          column-gap: 6px;

          .send-email {
            max-width: 100%;
            overflow-wrap: anywhere;
          }

          &.is-wrapped {
            .send-name-title {
              order: 1;
            }

            .sent-via {
              order: 2;
            }

            .send-email {
              order: 3;
              flex-basis: 100%;
            }
          }
        }
      }

      .receive {
        .receive-email {
          max-width: 700px;
          word-break: break-word;
        }
        span:nth-child(2) {
          color: var(--regular-text-color);
        }
      }

      .date {
        grid-column: 1 / -1;
      }

      .send-source,
      .source {
        white-space: nowrap;
        font-weight: bold;
        text-align: left;
      }
    }
  }
}

.shadow-html.is-light-compat {
  background: #FFFFFF !important;
  color: #13181D !important;
  border-radius: 8px;
  padding: 12px;
  border: 1px solid var(--light-border-color);
}

.email-text {
  font-family: inherit;
  white-space: pre-wrap;
  word-break: break-word;
  margin: 0;

  &.is-light-compat {
    background: #FFFFFF !important;
    color: #13181D !important;
    border-radius: 8px;
    padding: 14px;
    border: 1px solid var(--light-border-color);
  }
}

.bottom-distance {
  margin-bottom: 30px;
}

.ai-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.ai-btn-inner {
  display: inline-flex;
  align-items: center;
}

.foreign-lang-banner {
  margin-top: 10px;
  padding: 8px 12px;
  border-radius: 9px;
  border: 1px solid var(--el-color-primary-light-7);
  background: var(--el-color-primary-light-9);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.foreign-lang-left {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.foreign-lang-icon {
  color: var(--el-color-primary);
  flex-shrink: 0;
}

.foreign-lang-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.foreign-lang-close {
  cursor: pointer;
  color: var(--el-text-color-secondary);
  border-radius: 4px;

  &:hover {
    color: var(--el-text-color-primary);
  }
}

.ai-result-card {
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--light-border-color);
  background: var(--el-fill-color-light);
}

.ai-result-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.ai-result-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.ai-result-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ai-translated-subject {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  margin-bottom: 6px;
}

.ai-result-body {
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--el-text-color-regular);
  white-space: pre-wrap;
  word-break: break-word;
}

.icon.is-disabled {
  opacity: 0.45;
  pointer-events: none;
}

.raw-email-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 220px;
}

.raw-meta-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--light-border-color);
  background: var(--el-fill-color-light);
  font-size: 12.5px;
}

.raw-meta-row {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: 8px;
  align-items: center;

  @media (max-width: 560px) {
    grid-template-columns: 1fr;
    gap: 2px;
  }
}

@media (max-width: 767px) {
  .container .content .att {
    width: 100%;
    margin-top: 20px;
    margin-bottom: 16px;
    padding: 12px;

    .att-box {
      min-width: 0;
      width: 100%;
    }
  }
}

.raw-meta-label {
  color: var(--el-text-color-secondary);
  font-weight: 600;
}

.raw-meta-val {
  color: var(--el-text-color-primary);
  word-break: break-all;
}

.raw-auth-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.raw-reconstructed-tip {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.raw-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.raw-toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.raw-source-pre {
  margin: 0;
  padding: 12px 14px;
  max-height: 52vh;
  overflow: auto;
  border-radius: 8px;
  border: 1px solid var(--light-border-color);
  background: var(--el-fill-color-darker);
  color: var(--el-text-color-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-all;
}

</style>
