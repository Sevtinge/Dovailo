<template>
  <div id="login-box" :class="[
    { 'is-dark': uiStore.dark, 'has-custom-bg': Boolean(settingStore.settings.background) },
    'layout-' + loginUi.layout,
    'anim-' + loginUi.animation,
    'card-' + loginUi.cardStyle
  ]" :style="background ? 'background: var(--el-bg-color)' : ''">
    <div class="oauth-loading" :class="oauthLoading ? 'loading-show' : 'loading-hide'">
      <loading/>
    </div>

    <!-- 默认品牌视觉背景：云端极光网格 + 信鸽航迹动效 -->
    <div id="background-wrap" v-if="!settingStore.settings.background" aria-hidden="true">
      <template v-if="loginUi.animation !== 'minimal'">
        <div class="mesh-orb orb-1"></div>
        <div class="mesh-orb orb-2"></div>
        <div class="mesh-orb orb-3"></div>
        <div class="dot-grid"></div>
        <div class="stars"></div>
      </template>

      <!-- 信鸽飞行航线与滑翔剪影 SVG 舞台 -->
      <svg v-if="loginUi.animation === 'dove'" class="flight-stage" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="route-grad-1" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#38BDF8" stop-opacity="0"/>
            <stop offset="35%" stop-color="#38BDF8" stop-opacity="0.55"/>
            <stop offset="70%" stop-color="#6366F1" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#6366F1" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="route-grad-2" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#60A5FA" stop-opacity="0"/>
            <stop offset="45%" stop-color="#2563EB" stop-opacity="0.4"/>
            <stop offset="100%" stop-color="#818CF8" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="dove-wing-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.96"/>
            <stop offset="100%" stop-color="#DBEAFE" stop-opacity="0.88"/>
          </linearGradient>
          <filter id="soft-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>

          <!-- 航迹路径定义 -->
          <path id="flight-arc-1" d="M -120 760 C 180 540, 420 260, 960 110"/>
          <path id="flight-arc-2" d="M -80 470 C 260 360, 520 430, 1020 190"/>
          <path id="flight-arc-3" d="M 40 940 C 310 680, 560 560, 1140 360"/>

          <!-- 极简折纸信鸽图标（朝向 +X 轴，配合 animateMotion rotate="auto" 沿曲线自然偏航） -->
          <g id="origami-dove">
            <g class="dove-flap">
              <!-- 主翼与机身 -->
              <path d="M 20 0 L -15 -13 L -6 -1 L -19 -3 L -8 3 L -16 12 Z" fill="url(#dove-wing-grad)" stroke="rgba(37,99,235,0.38)" stroke-width="1.1" stroke-linejoin="round"/>
              <!-- 机翼折面高光 -->
              <path d="M 20 0 L -6 -1 L -15 -13 Z" fill="rgba(56,189,248,0.34)"/>
            </g>
          </g>
        </defs>

        <!-- 虚线云端航迹 -->
        <use href="#flight-arc-1" class="flight-arc arc-1" fill="none" stroke="url(#route-grad-1)" stroke-width="1.6" stroke-dasharray="6 10"/>
        <use href="#flight-arc-2" class="flight-arc arc-2" fill="none" stroke="url(#route-grad-2)" stroke-width="1.3" stroke-dasharray="4 10"/>
        <use href="#flight-arc-3" class="flight-arc arc-3" fill="none" stroke="url(#route-grad-1)" stroke-width="1.2" stroke-dasharray="5 12"/>

        <!-- 沿航迹飞驰的光点信号 -->
        <circle r="3.5" fill="#38BDF8" filter="url(#soft-glow)" opacity="0.85">
          <animateMotion dur="9s" repeatCount="indefinite" rotate="auto">
            <mpath href="#flight-arc-1"/>
          </animateMotion>
        </circle>
        <circle r="2.8" fill="#818CF8" filter="url(#soft-glow)" opacity="0.75">
          <animateMotion dur="12s" begin="-4s" repeatCount="indefinite" rotate="auto">
            <mpath href="#flight-arc-2"/>
          </animateMotion>
        </circle>

        <!-- 沿航迹滑翔的信鸽群 -->
        <g filter="url(#soft-glow)" opacity="0.95">
          <use href="#origami-dove" transform="scale(1.35)"/>
          <animateMotion dur="14s" begin="-2s" repeatCount="indefinite" rotate="auto">
            <mpath href="#flight-arc-1"/>
          </animateMotion>
        </g>
        <g filter="url(#soft-glow)" opacity="0.78">
          <use href="#origami-dove" transform="scale(0.95)"/>
          <animateMotion dur="17s" begin="-8s" repeatCount="indefinite" rotate="auto">
            <mpath href="#flight-arc-2"/>
          </animateMotion>
        </g>
        <g opacity="0.62">
          <use href="#origami-dove" transform="scale(0.8)"/>
          <animateMotion dur="19s" begin="-5s" repeatCount="indefinite" rotate="auto">
            <mpath href="#flight-arc-3"/>
          </animateMotion>
        </g>
        <g opacity="0.5">
          <use href="#origami-dove" transform="scale(0.65)"/>
          <animateMotion dur="14s" begin="-9.5s" repeatCount="indefinite" rotate="auto">
            <mpath href="#flight-arc-1"/>
          </animateMotion>
        </g>
      </svg>

      <!-- 远景柔和云层 -->
      <template v-if="loginUi.animation !== 'minimal'">
        <div class="horizon-cloud hc-1"></div>
        <div class="horizon-cloud hc-2"></div>
      </template>
    </div>
    <div v-else class="custom-bg-layer" :style="background"></div>

    <!-- 主内容双栏/居中布局 -->
    <div class="login-layout">
      <!-- 左侧极简品牌标语（桌面端且左右布局时显示，可在系统设置个性化中自定义） -->
      <section class="brand-stage" v-if="!settingStore.settings.background && loginUi.layout === 'split' && loginUi.showBrand">
        <h1 class="brand-headline">{{ brandTitleText }}</h1>
        <p class="brand-tagline" v-if="brandTaglineText">{{ brandTaglineText }}</p>
        <div class="feature-pills" v-if="loginUi.showFeatures && brandFeatures.length">
          <span class="pill" v-for="(item, idx) in brandFeatures" :key="idx">{{ item }}</span>
        </div>
      </section>

      <!-- 右侧/居中玻璃拟态登录卡片 -->
      <div class="form-wrapper">
        <div class="container">
          <div class="card-header">
            <div class="form-logo-wrap">
              <img class="form-logo" :src="logoUrl" alt="Dovailo"/>
            </div>
            <div class="title-group">
              <span class="form-title">{{ settingStore.settings.title }}</span>
              <span class="form-desc" v-if="show === 'login'">{{ $t('loginTitle') }}</span>
              <span class="form-desc" v-else>{{ $t('regTitle') }}</span>
            </div>
          </div>

          <!-- 分段切换：登录 / 注册 -->
          <div class="auth-tabs" v-if="settingStore.settings.register === 0">
            <button type="button" class="auth-tab" :class="{ active: show === 'login' }" @click="show = 'login'">
              {{ $t('loginBtn') }}
            </button>
            <button type="button" class="auth-tab" :class="{ active: show !== 'login' }" @click="show = 'register'">
              {{ $t('regBtn') }}
            </button>
            <span class="auth-tab-indicator" :class="{ right: show !== 'login' }"></span>
          </div>

          <!-- 同格叠加容器：保证登录/注册切换时卡片高度完全一致不跳动 -->
          <div class="auth-panels">
            <div class="form-fields login-fields" :class="{ 'is-hidden': show !== 'login' }" :aria-hidden="show !== 'login'">
              <div class="form-inputs">
                <div class="field-group">
                  <label class="field-label">{{ $t('emailAccount') }}</label>
                  <el-input :class="!hideLoginDomain ? 'email-input' : ''" v-model="form.email"
                            type="text" :placeholder="$t('emailAccount')" autocomplete="off" @keyup.enter="submit">
                    <template #append v-if="!hideLoginDomain">
                      <div class="domain-trigger" @click.stop="openSelect">
                        <el-select
                            v-if="show === 'login'"
                            ref="mySelect"
                            v-model="suffix"
                            :placeholder="$t('select')"
                            class="select"
                        >
                          <el-option
                              v-for="item in domainList"
                              :key="item"
                              :label="item"
                              :value="item"
                          />
                        </el-select>
                        <div class="domain-label">
                          <span>{{ suffix }}</span>
                          <Icon class="setting-icon" icon="mingcute:down-small-fill" width="18" height="18"/>
                        </div>
                      </div>
                    </template>
                  </el-input>
                </div>
                <div class="field-group">
                  <label class="field-label">{{ $t('password') }}</label>
                  <el-input v-model="form.password" :placeholder="$t('password')" type="password" show-password autocomplete="off" @keyup.enter="submit">
                  </el-input>
                </div>
              </div>
              <div class="form-actions">
                <el-button class="btn primary-btn" type="primary" @click="submit" :loading="loginLoading"
                >{{ $t('loginBtn') }}
                </el-button>
                <el-button v-if="passkeySupported" class="btn passkey-btn" :loading="passkeyLoading" @click="loginWithPasskey">
                  <Icon icon="fluent:key-24-regular" width="18" height="18" style="margin-right: 8px"/>
                  {{ $t('passkeyLogin') }}
                </el-button>
                <div class="oauth-group" v-if="oauthProviders.length">
                  <div class="oauth-divider"><span>{{ isZh ? '或使用以下方式继续' : 'Or continue with' }}</span></div>
                  <el-button v-for="p in oauthProviders" :key="p.key" class="btn oauth-btn" @click="oauthLogin(p.key)">
                    <el-avatar v-if="p.iconType === 'image'" :src="p.icon" :size="18" style="margin-right: 10px" />
                    <Icon v-else :icon="p.icon" width="18" height="18" style="margin-right: 10px" />
                    {{ p.label }}
                  </el-button>
                </div>
              </div>
            </div>

            <div class="form-fields register-fields" v-if="settingStore.settings.register === 0" :class="{ 'is-hidden': show === 'login' }" :aria-hidden="show === 'login'">
              <div class="form-inputs">
                <div class="field-group">
                  <label class="field-label">{{ $t('emailAccount') }}</label>
                  <el-input :class="!hideLoginDomain ? 'email-input' : ''" v-model="registerForm.email" type="text" :placeholder="$t('emailAccount')"
                            autocomplete="off" @keyup.enter="submitRegister">
                    <template #append v-if="!hideLoginDomain">
                      <div class="domain-trigger" @click.stop="openSelect">
                        <el-select
                            v-if="show !== 'login'"
                            ref="mySelect"
                            v-model="suffix"
                            :placeholder="$t('select')"
                            class="select"
                        >
                          <el-option
                              v-for="item in domainList"
                              :key="item"
                              :label="item"
                              :value="item"
                          />
                        </el-select>
                        <div class="domain-label">
                          <span>{{ suffix }}</span>
                          <Icon class="setting-icon" icon="mingcute:down-small-fill" width="18" height="18"/>
                        </div>
                      </div>
                    </template>
                  </el-input>
                </div>
                <div class="field-group">
                  <label class="field-label">{{ $t('password') }}</label>
                  <el-input v-model="registerForm.password" :placeholder="$t('password')" type="password" show-password autocomplete="off" @keyup.enter="submitRegister"/>
                </div>
                <div class="field-group">
                  <label class="field-label">{{ $t('confirmPwd') }}</label>
                  <el-input v-model="registerForm.confirmPassword" :placeholder="$t('confirmPwd')" type="password" show-password
                            autocomplete="off" @keyup.enter="submitRegister"/>
                </div>
                <div class="field-group" v-if="settingStore.settings.regKey === 0">
                  <label class="field-label">{{ $t('regKey') }}</label>
                  <el-input v-model="registerForm.code" :placeholder="$t('regKey')"
                            type="text" autocomplete="off" @keyup.enter="submitRegister"/>
                </div>
                <div class="field-group" v-if="settingStore.settings.regKey === 2">
                  <label class="field-label">{{ $t('regKeyOptional') }}</label>
                  <el-input v-model="registerForm.code"
                            :placeholder="$t('regKeyOptional')" type="text" autocomplete="off" @keyup.enter="submitRegister"/>
                </div>
                <div v-show="verifyShow"
                     ref="turnstileContainer"
                     :key="turnstileContainerKey"
                     class="register-turnstile"
                     :data-sitekey="settingStore.settings.siteKey"
                     data-callback="onTurnstileSuccess"
                     data-error-callback="onTurnstileError"
                     data-after-interactive-callback="loadAfter"
                     data-before-interactive-callback="loadBefore"
                >
                  <span style="font-size: 12px;color: #F56C6C" v-if="botJsError">{{ $t('verifyModuleFailed', {action: $t('regBtn')}) }}</span>
                </div>
              </div>
              <div class="form-actions">
                <el-button class="btn primary-btn" style="margin: 0" type="primary" @click="submitRegister" :loading="registerLoading"
                >{{ $t('regBtn') }}
                </el-button>
                <div class="oauth-group" v-if="oauthProviders.length">
                  <div class="oauth-divider"><span>{{ isZh ? '或使用以下方式继续' : 'Or continue with' }}</span></div>
                  <el-button v-for="p in oauthProviders" :key="p.key" class="btn oauth-btn" @click="oauthLogin(p.key)">
                    <el-avatar v-if="p.iconType === 'image'" :src="p.icon" :size="18" style="margin-right: 10px" />
                    <Icon v-else :icon="p.icon" width="18" height="18" style="margin-right: 10px" />
                    {{ p.label }}
                  </el-button>
                </div>
              </div>
            </div>
          </div>

          <template v-if="settingStore.settings.register === 0">
            <div class="switch" @click="show = 'register'" v-if="show === 'login'">{{ $t('noAccount') }}
              <span>{{ $t('regSwitch') }}</span></div>
            <div class="switch" @click="show = 'login'" v-else>{{ $t('hasAccount') }} <span>{{ $t('loginSwitch') }}</span>
            </div>
          </template>
        </div>
      </div>
    </div>

    <el-dialog class="bind-dialog" v-model="showBindForm"  title="注册邮箱" >
      <div class="bind-container">
        <el-input :class="!hideLoginDomain ? 'email-input' : ''" v-model="bindForm.email" type="text" :placeholder="$t('emailAccount')" autocomplete="off" @keyup.enter="bind">
          <template #append v-if="!hideLoginDomain">
            <div class="domain-trigger" @click.stop="openSelect">
              <el-select
                  ref="mySelect"
                  v-model="suffix"
                  :placeholder="$t('select')"
                  class="select"
              >
                <el-option
                    v-for="item in domainList"
                    :key="item"
                    :label="item"
                    :value="item"
                />
              </el-select>
              <div class="domain-label">
                <span>{{ suffix }}</span>
                <Icon class="setting-icon" icon="mingcute:down-small-fill" width="18" height="18"/>
              </div>
            </div>
          </template>
        </el-input>
        <el-input v-if="settingStore.settings.regKey === 0" v-model="bindForm.code" :placeholder="$t('regKey')"
                  type="text" autocomplete="off" @keyup.enter="bind"/>
        <el-input v-if="settingStore.settings.regKey === 2" v-model="bindForm.code"
                  :placeholder="$t('regKeyOptional')" type="text" autocomplete="off" @keyup.enter="bind"/>
        <el-button class="btn primary-btn" type="primary" @click="bind" :loading="bindLoading"
        >绑定
        </el-button>
      </div>
    </el-dialog>

    <el-dialog
      class="twofa-dialog"
      v-model="twoFaState.visible"
      :title="twoFaState.mode === 'passkey' ? $t('twoFaLoginPasskeyTitle') : $t('twoFaLoginTitle')"
      width="400"
      align-center
      :close-on-click-modal="false"
      @close="resetTwoFaState"
    >
      <div v-if="twoFaState.mode === 'passkey'" class="twofa-body">
        <div class="twofa-passkey-box">
          <div class="twofa-icon-wrap">
            <Icon icon="fluent:fingerprint-24-regular" width="32" height="32"/>
          </div>
          <div class="twofa-tip">{{ $t('twoFaLoginPasskeyHint') }}</div>
        </div>
        <div class="twofa-actions">
          <el-button type="primary" :loading="twoFaState.verifyingPasskey" @click="retryTwoFaPasskey" style="width: 100%">
            {{ $t('twoFaRetryPasskey') }}
          </el-button>
          <el-button text @click="switchToTwoFaCode(true)" style="width: 100%">
            {{ $t('twoFaUseCodeInstead') }}
          </el-button>
        </div>
      </div>

      <div v-else class="twofa-body">
        <div v-if="twoFaState.fallbackFromPasskey" class="twofa-fallback-banner">
          <Icon icon="fluent:info-20-regular" width="16" height="16"/>
          <span>{{ $t('twoFaLoginFallbackTip') }}</span>
        </div>
        <div v-else class="twofa-tip">{{ $t('twoFaLoginTotpHint') }}</div>

        <el-input
          ref="twoFaCodeInputRef"
          v-model="twoFaState.code"
          maxlength="6"
          inputmode="numeric"
          autocomplete="one-time-code"
          class="twofa-code-input"
          :placeholder="$t('twoFaCodePlaceholder')"
          @input="twoFaState.code = twoFaState.code.replace(/\D/g, '').slice(0, 6)"
          @keyup.enter="submitTwoFaCode"
        />

        <div class="twofa-actions">
          <el-button
            type="primary"
            class="btn primary-btn"
            style="width: 100%"
            :loading="twoFaState.verifyingCode"
            @click="submitTwoFaCode"
          >
            {{ $t('twoFaVerifyLoginBtn') }}
          </el-button>
          <el-button
            v-if="twoFaState.hasPasskey && passkeySupported"
            text
            type="primary"
            :loading="twoFaState.verifyingPasskey"
            @click="retryTwoFaPasskey"
            style="width: 100%"
          >
            <Icon icon="fluent:key-20-regular" width="15" height="15" style="margin-right: 6px"/>
            {{ $t('twoFaRetryPasskey') }}
          </el-button>
        </div>
      </div>
    </el-dialog>
    <ThemeWidgetSlot name="login-extra" />
    <a v-show="settingStore.settings.projectLink" class="github" href="https://github.com/Dovailo/Dovailo" target="_blank" rel="noopener" title="Dovailo on GitHub">
      <Icon icon="mingcute:github-line" width="20" height="20" />
    </a>
  </div>
</template>

<script setup>
import router from "@/router";
import {useRoute} from "vue-router";
import {computed, nextTick, reactive, ref} from "vue";
import {login, login2faVerify, login2faPasskey, login2faPasskeyOptions} from "@/request/login.js";
import {register} from "@/request/login.js";
import {websiteConfig} from "@/request/setting.js";
import {isEmail} from "@/utils/verify-utils.js";
import {useSettingStore} from "@/store/setting.js";
import {useAccountStore} from "@/store/account.js";
import {useUserStore} from "@/store/user.js";
import {useUiStore} from "@/store/ui.js";
import {Icon} from "@iconify/vue";
import {cvtR2Url} from "@/utils/convert.js";
import {loginUserInfo} from "@/request/my.js";
import {permsToRouter} from "@/perm/perm.js";
import {useI18n} from "vue-i18n";
import {oauthBindUser, oauthLinuxDoLogin, oauthGithubLogin, oauthGoogleLogin} from "@/request/ouath.js";
import {passkeyLoginOptions, passkeyLoginVerify} from "@/request/passkey.js";
import ThemeWidgetSlot from "@/theme/ThemeWidgetSlot.vue";
import {applyActiveTheme, BUILTIN_THEME_ID} from "@/theme/runtime.js";
import {isPasskeySupported, getPasskeyAssertion} from "@/utils/passkey.js";
import {reloadTurnstileScript} from "@/utils/turnstile-script.js";
import loading from "@/components/loading/index.vue";

const {t, locale} = useI18n();
const isZh = computed(() => String(locale.value || '').toLowerCase().startsWith('zh'));
const accountStore = useAccountStore();
const userStore = useUserStore();
const uiStore = useUiStore();
const settingStore = useSettingStore();
const route = useRoute();
const loginLoading = ref(false)
const passkeyLoading = ref(false)
const passkeySupported = isPasskeySupported()
const bindLoading = ref(false)
const oauthLoading = ref(false);
const showBindForm = ref(false);
const show = ref('login')

const oauthKeys = ['linuxdo', 'github', 'google']

const oauthProvider = computed(() => {
  const fromState = route.query.state
  if (oauthKeys.includes(fromState)) return fromState
  const fromStore = sessionStorage.getItem('oauthProvider')
  return oauthKeys.includes(fromStore) ? fromStore : null
})

const oauthProviders = computed(() => {
  const allProviders = [
    { key: 'google', label: 'Google', icon: 'devicon:google', iconType: 'iconify' },
    { key: 'github', label: 'GitHub', icon: 'codicon:github-inverted', iconType: 'iconify' },
    { key: 'linuxdo', label: 'LinuxDo', icon: '/image/linuxdo.webp', iconType: 'image' },
  ]
  return allProviders.filter(p => settingStore.settings[p.key + 'Switch'] === 0)
})

const bindForm = reactive({
  email: '',
  oauthUserId: '',
  code: ''
})

const form = reactive({
  email: '',
  password: '',

});
const mySelect = ref()
const suffix = ref('')
const registerForm = reactive({
  email: '',
  password: '',
  confirmPassword: '',
  code: null
})
const domainList = settingStore.domainList;
const registerLoading = ref(false)
suffix.value = domainList[0]
const verifyShow = ref(false)
let verifyToken = ''
let turnstileId = null
let botJsError = ref(false)
let verifyErrorCount = 0
let turnstileRecoveryAttempted = false
const turnstileContainer = ref(null)
const turnstileContainerKey = ref(0)

async function recoverTurnstile() {
  if (turnstileRecoveryAttempted) return
  turnstileRecoveryAttempted = true
  botJsError.value = false
  verifyToken = ''
  turnstileId = null
  turnstileContainerKey.value++
  try {
    const api = await reloadTurnstileScript()
    await nextTick()
    if (show.value === 'login' || !turnstileContainer.value) return
    turnstileId = api.render(turnstileContainer.value)
  } catch (error) {
    botJsError.value = true
    console.warn('Turnstile recovery failed', error)
  } finally {
    turnstileRecoveryAttempted = false
  }
}

window.onTurnstileSuccess = (token) => {
  verifyToken = token;
};

window.onTurnstileError = (e) => {
  if (verifyErrorCount >= 4) {
    return
  }
  verifyErrorCount++
  console.warn('人机验加载失败', e)
  setTimeout(() => {
    nextTick(() => {
      if (!turnstileId) {
        turnstileId = window.turnstile.render('.register-turnstile')
      } else {
        window.turnstile.reset(turnstileId);
      }
    })
  }, 1500)
};

window.loadAfter = (e) => {
  console.log('loadAfter')
}

window.loadBefore = (e) => {
  console.log('loadBefore')
}

const loginOpacity = computed(() => {
  const opacity = settingStore.settings.loginOpacity
  return uiStore.dark ? `rgba(0, 0, 0, ${opacity})` : `rgba(255, 255, 255, ${opacity})`
})

const hideLoginDomain = computed(() => settingStore.settings.loginDomain === 1)

const logoUrl = `${import.meta.env.BASE_URL}mail-pwa.png`

const loginUi = computed(() => {
  const raw = settingStore.settings.loginUi
  let cfg = {}
  if (raw && typeof raw === 'object') {
    cfg = raw
  } else if (typeof raw === 'string') {
    try { cfg = JSON.parse(raw) || {} } catch { cfg = {} }
  }
  return {
    layout: cfg.layout === 'center' ? 'center' : 'split',
    animation: ['dove', 'aurora', 'minimal'].includes(cfg.animation) ? cfg.animation : 'dove',
    cardStyle: cfg.cardStyle === 'solid' ? 'solid' : 'glass',
    showBrand: cfg.showBrand !== false,
    brandTitle: cfg.brandTitle || '',
    brandTagline: cfg.brandTagline !== undefined ? cfg.brandTagline : null,
    showFeatures: Boolean(cfg.showFeatures),
    features: Array.isArray(cfg.features) ? cfg.features : []
  }
})

const brandTitleText = computed(() => loginUi.value.brandTitle || settingStore.settings.title || 'Dovailo')

const brandTaglineText = computed(() => {
  if (loginUi.value.brandTagline !== null) {
    return loginUi.value.brandTagline
  }
  return isZh.value ? '轻盈如信鸽，迅捷如云端' : 'Swift as a dove, light as the cloud'
})

const brandFeatures = computed(() => {
  if (loginUi.value.features.length) return loginUi.value.features
  return isZh.value
    ? ['WebSocket 实时收信', 'Workers AI 验证码识别', 'Web App 新邮件推送']
    : ['Real-Time Inbox', 'AI Code Extraction', 'Web App Push']
})

const background = computed(() => {

  return settingStore.settings.background ? {
    'background-image': `url(${cvtR2Url(settingStore.settings.background)})`,
    'background-repeat': 'no-repeat',
    'background-size': 'cover',
    'background-position': 'center'
  } : ''
})

const openSelect = () => {
  mySelect.value.toggleMenu()
}

const getFullEmail = (email) => {
  return hideLoginDomain.value ? email : email + suffix.value
}

const getEmailName = (email) => {
  return email.split('@')[0]
}

async function loginWithPasskey() {
  if (!passkeySupported || passkeyLoading.value) return
  passkeyLoading.value = true
  try {
    const emailInput = form.email.trim() ? getFullEmail(form.email.trim()) : ''
    const { challengeId, publicKey } = await passkeyLoginOptions(emailInput)
    const credential = await getPasskeyAssertion(publicKey)
    const data = await passkeyLoginVerify({ challengeId, credential })
    await saveToken(data.token)
  } catch (e) {
    const isCancel = e?.name === 'NotAllowedError' || e?.name === 'AbortError'
    if (isCancel) {
      ElMessage({
        message: t('passkeyCancelled'),
        type: 'info',
        plain: true,
      })
    } else if (!e?.code) {
      ElMessage({
        message: t('passkeyFailed'),
        type: 'error',
        plain: true,
      })
    }
  } finally {
    passkeyLoading.value = false
  }
}

function oauthLogin(provider) {
  const clientId = settingStore.settings[provider + 'ClientId']
  const redirectUri = encodeURIComponent(window.location.origin + '/login')
  sessionStorage.setItem('oauthProvider', provider)
  const authorizeUrls = {
    linuxdo: `https://connect.linux.do/oauth2/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=openid+profile+email&state=${provider}`,
    github: `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=user:email&state=${provider}`,
    google: `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=openid+profile+email&state=${provider}`,
  }
  window.location.href = authorizeUrls[provider]
}

const loginFns = {
  linuxdo: oauthLinuxDoLogin,
  github: oauthGithubLogin,
  google: oauthGoogleLogin,
}

oauthGetUser();

async function oauthGetUser() {

  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  if (!code || !oauthProvider.value) return

  const provider = oauthProvider.value
  oauthLoading.value = true
  sessionStorage.removeItem('oauthProvider')
  window.history.replaceState({}, '', window.location.origin + window.location.pathname)

  loginFns[provider](code, window.location.origin + '/login').then(data => {

    bindForm.oauthUserId = data.userInfo.oauthUserId;

    if (!data.token) {
      showBindForm.value = true
      oauthLoading.value = false
      ElMessage({
        message: '请注册绑定一个邮箱',
        type: 'warning',
        duration: 4000,
        plain: true,
      })
      return;
    }

    saveToken(data.token);
  }).catch(() => {
    oauthLoading.value = false
  })
}

function bind() {

  if (bindLoading.value) return

  if (!bindForm.email) {
    ElMessage({
      message: t('emptyEmailMsg'),
      type: 'error',
      plain: true,
    })
    return
  }


  if (getEmailName(bindForm.email).length < settingStore.settings.minEmailPrefix) {
    ElMessage({
      message: t('minEmailPrefix', {msg: settingStore.settings.minEmailPrefix}),
      type: 'error',
      plain: true,
    })
    return
  }

  let email = getFullEmail(bindForm.email);


  if (!isEmail(email)) {
    ElMessage({
      message: t('notEmailMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  if (settingStore.settings.regKey === 0) {

    if (!bindForm.code) {

      ElMessage({
        message: t('emptyRegKeyMsg'),
        type: 'error',
        plain: true,
      })
      return
    }

  }

  const form = {email, oauthUserId: bindForm.oauthUserId, code: bindForm.code}

  bindLoading.value = true
  oauthBindUser(form).then(data => {
    saveToken(data.token)
  }).catch(() => {
    bindLoading.value = false
  })
}

const submit = () => {

  if (loginLoading.value) return

  if (!form.email) {
    ElMessage({
      message: t('emptyEmailMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  let email = getFullEmail(form.email);

  if (!isEmail(email)) {
    ElMessage({
      message: t('notEmailMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  if (!form.password) {
    ElMessage({
      message: t('emptyPwdMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  loginLoading.value = true
  login(email, form.password).then(async data => {
    if (data?.requires2fa) {
      await startTwoFaChallenge(data)
      return
    }
    await saveToken(data.token)
  }).finally(() => {
    loginLoading.value = false
  })
}

const twoFaCodeInputRef = ref(null)
const twoFaState = reactive({
  visible: false,
  mode: 'totp',
  ticket: '',
  hasPasskey: false,
  fallbackFromPasskey: false,
  verifyingPasskey: false,
  verifyingCode: false,
  code: ''
})

function resetTwoFaState() {
  twoFaState.visible = false
  twoFaState.mode = 'totp'
  twoFaState.ticket = ''
  twoFaState.hasPasskey = false
  twoFaState.fallbackFromPasskey = false
  twoFaState.verifyingPasskey = false
  twoFaState.verifyingCode = false
  twoFaState.code = ''
}

async function focusTwoFaCode() {
  await nextTick()
  twoFaCodeInputRef.value?.focus?.()
}

function switchToTwoFaCode(isFallback = false) {
  twoFaState.mode = 'totp'
  twoFaState.fallbackFromPasskey = isFallback
  twoFaState.verifyingPasskey = false
  twoFaState.code = ''
  focusTwoFaCode()
}

async function startTwoFaChallenge(data) {
  twoFaState.ticket = data.ticket
  twoFaState.hasPasskey = Boolean(data.hasPasskey)
  twoFaState.code = ''
  twoFaState.fallbackFromPasskey = false
  twoFaState.visible = true

  if (data.method === 'passkey' && passkeySupported && data.passkeyOptions) {
    twoFaState.mode = 'passkey'
    await verifyTwoFaWithPasskey(data.passkeyOptions)
  } else {
    switchToTwoFaCode(Boolean(data.hasPasskey && !passkeySupported))
  }
}

async function verifyTwoFaWithPasskey(passkeyOptions) {
  if (twoFaState.verifyingPasskey || !twoFaState.ticket) return
  twoFaState.mode = 'passkey'
  twoFaState.verifyingPasskey = true
  try {
    const credential = await getPasskeyAssertion(passkeyOptions.publicKey)
    const res = await login2faPasskey({
      ticket: twoFaState.ticket,
      challengeId: passkeyOptions.challengeId,
      credential
    }, { noMsg: true })
    resetTwoFaState()
    await saveToken(res.token)
  } catch (e) {
    // 通行密钥未通过（取消、不支持或校验失败），自动切换为 6 位 2FA 验证码
    if (twoFaState.visible && twoFaState.ticket && twoFaState.mode === 'passkey') {
      switchToTwoFaCode(true)
    }
  } finally {
    twoFaState.verifyingPasskey = false
  }
}

async function retryTwoFaPasskey() {
  if (twoFaState.verifyingPasskey || !twoFaState.ticket) return
  twoFaState.verifyingPasskey = true
  try {
    const options = await login2faPasskeyOptions(twoFaState.ticket)
    twoFaState.verifyingPasskey = false
    await verifyTwoFaWithPasskey(options)
  } catch {
    twoFaState.verifyingPasskey = false
    switchToTwoFaCode(true)
  }
}

async function submitTwoFaCode() {
  if (twoFaState.verifyingCode || !twoFaState.ticket) return
  if (!/^\d{6}$/.test(twoFaState.code)) {
    ElMessage({
      message: t('twoFaCodeRequired'),
      type: 'warning',
      plain: true,
    })
    return
  }
  twoFaState.verifyingCode = true
  try {
    const res = await login2faVerify(twoFaState.ticket, twoFaState.code)
    resetTwoFaState()
    await saveToken(res.token)
  } finally {
    twoFaState.verifyingCode = false
  }
}

async function saveToken(token) {
  localStorage.setItem('token', token)
  refreshWebsiteConfig()
  const user = await loginUserInfo();
  accountStore.currentAccountId = user.account.accountId;
  accountStore.currentAccount = user.account;
  userStore.user = user;
  if (typeof user.uiTheme === 'string') {
    uiStore.customThemeId = user.uiTheme === 'classic' ? BUILTIN_THEME_ID : user.uiTheme;
    void applyActiveTheme();
  }
  const routers = permsToRouter(user.permKeys);
  routers.forEach(routerData => {
    router.addRoute('layout', routerData);
  });
  await router.replace({name: 'layout'})
  uiStore.showNotice()
  oauthLoading.value = false;
  bindLoading.value = false;
}

function refreshWebsiteConfig() {
  websiteConfig().then(setting => {
    settingStore.settings = setting
    settingStore.domainList = setting.domainList
    if (!suffix.value && setting.domainList.length > 0) {
      suffix.value = setting.domainList[0]
    }
    document.title = setting.title || 'Dovailo'
  }).catch(e => {
    console.error(e)
  })
}


function submitRegister() {

  if (registerLoading.value) return

  if (!registerForm.email) {
    ElMessage({
      message: t('emptyEmailMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  console.log(registerForm.email)

  if (getEmailName(registerForm.email).length < settingStore.settings.minEmailPrefix) {
    ElMessage({
      message: t('minEmailPrefix', {msg: settingStore.settings.minEmailPrefix}),
      type: 'error',
      plain: true,
    })
    return
  }

  const email = getFullEmail(registerForm.email);

  if (!isEmail(email)) {
    ElMessage({
      message: t('notEmailMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  if (!registerForm.password) {
    ElMessage({
      message: t('emptyPwdMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  if (registerForm.password.length < 6) {
    ElMessage({
      message: t('pwdLengthMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  if (registerForm.password !== registerForm.confirmPassword) {

    ElMessage({
      message: t('confirmPwdFailMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  if (settingStore.settings.regKey === 0) {

    if (!registerForm.code) {

      ElMessage({
        message: t('emptyRegKeyMsg'),
        type: 'error',
        plain: true,
      })
      return
    }

  }

  if (!verifyToken && (settingStore.settings.registerVerify === 0 || (settingStore.settings.registerVerify === 2 && settingStore.settings.regVerifyOpen))) {
    if (turnstileRecoveryAttempted) return
    if (!verifyShow.value) {
      verifyShow.value = true
      nextTick(() => {
        if (!turnstileId) {
          try {
            turnstileId = window.turnstile.render('.register-turnstile')
          } catch (e) {
            botJsError.value = true
            console.log('人机验证js加载失败')
            recoverTurnstile()
          }
        } else {
          window.turnstile.reset('.register-turnstile')
        }
      })
    } else if (botJsError.value) {
      recoverTurnstile()
    } else {
      ElMessage({
        message: t('botVerifyMsg'),
        type: "error",
        plain: true
      })
    }
    return;
  }

  registerLoading.value = true

  const form = {
    email,
    password: registerForm.password,
    token: verifyToken,
    code: registerForm.code
  }

  register(form).then(({regVerifyOpen}) => {
    show.value = 'login'
    registerForm.email = ''
    registerForm.password = ''
    registerForm.confirmPassword = ''
    registerForm.code = ''
    registerLoading.value = false
    verifyToken = ''
    settingStore.settings.regVerifyOpen = regVerifyOpen
    verifyShow.value = false
    ElMessage({
      message: t('regSuccessMsg'),
      type: 'success',
      plain: true,
    })
  }).catch(res => {

    registerLoading.value = false

    if (res.code === 400) {
      verifyToken = ''
      settingStore.settings.regVerifyOpen = true
      if (turnstileId) {
        window.turnstile.reset(turnstileId)
      } else {
        nextTick(() => {
          turnstileId = window.turnstile.render('.register-turnstile')
        })
      }
      verifyShow.value = true

    }
  });
}

</script>


<style>
.el-select-dropdown__item {
  padding: 0 15px;
}

.no-autofill-pwd {
  .el-input__inner {
    -webkit-text-security: disc !important;
  }
}
</style>

<style lang="scss" scoped>
#login-box {
  position: relative;
  height: 100%;
  width: 100%;
  margin: 0;
  padding: 0;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  background: linear-gradient(145deg, #eef6ff 0%, #e0eeff 48%, #e8e9ff 100%);
  color: #0f172a;

  &.is-dark {
    background: linear-gradient(145deg, #09090a 0%, #121213 52%, #18181a 100%);
    color: #f4f4f5;
  }
}

.custom-bg-layer {
  position: absolute;
  inset: 0;
  z-index: 0;
}

/* ========== 背景视觉：极光网格 + 信鸽航迹舞台 ========== */
#background-wrap {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.mesh-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  will-change: transform;
}

.orb-1 {
  width: 640px;
  height: 640px;
  left: -140px;
  top: -180px;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.42) 0%, rgba(56, 189, 248, 0) 70%);
  animation: orbFloat1 18s ease-in-out infinite;
}

.orb-2 {
  width: 560px;
  height: 560px;
  left: 26%;
  bottom: -180px;
  background: radial-gradient(circle, rgba(99, 102, 241, 0.34) 0%, rgba(99, 102, 241, 0) 70%);
  animation: orbFloat2 22s ease-in-out infinite;
}

.orb-3 {
  width: 480px;
  height: 480px;
  right: -120px;
  top: 10%;
  background: radial-gradient(circle, rgba(37, 99, 235, 0.24) 0%, rgba(37, 99, 235, 0) 70%);
  animation: orbFloat3 20s ease-in-out infinite;
}

.is-dark {
  .orb-1 {
    background: radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, rgba(56, 189, 248, 0) 70%);
  }
  .orb-2 {
    background: radial-gradient(circle, rgba(99, 102, 241, 0.32) 0%, rgba(99, 102, 241, 0) 70%);
  }
  .orb-3 {
    background: radial-gradient(circle, rgba(37, 99, 235, 0.22) 0%, rgba(37, 99, 235, 0) 70%);
  }
}

.dot-grid {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(37, 99, 235, 0.14) 1px, transparent 1px);
  background-size: 28px 28px;
  mask-image: radial-gradient(ellipse 75% 75% at 35% 45%, #000 20%, transparent 80%);
  -webkit-mask-image: radial-gradient(ellipse 75% 75% at 35% 45%, #000 20%, transparent 80%);
}

.is-dark .dot-grid {
  background-image: radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px);
}

.stars {
  position: absolute;
  inset: 0;
  opacity: 0;
  background-image:
    radial-gradient(1.5px 1.5px at 8% 20%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 22% 62%, #fff 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 35% 12%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 48% 44%, #fff 50%, transparent 51%),
    radial-gradient(2px 2px at 60% 78%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 72% 28%, #fff 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 15% 85%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 42% 90%, #fff 50%, transparent 51%);
}

.is-dark .stars {
  animation: twinkle 4s ease-in-out infinite alternate;
}

.flight-stage {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.flight-arc {
  animation: dashFlow 24s linear infinite;
}

.arc-2 {
  animation-duration: 30s;
  animation-direction: reverse;
}

.arc-3 {
  animation-duration: 36s;
}

.dove-flap {
  transform-origin: center;
  animation: wingPulse 1.6s ease-in-out infinite;
}

.horizon-cloud {
  position: absolute;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.55);
  filter: blur(28px);
}

.hc-1 {
  width: 420px;
  height: 90px;
  left: -80px;
  bottom: 6%;
  animation: cloudDrift 55s linear infinite;
}

.hc-2 {
  width: 340px;
  height: 75px;
  left: 20%;
  bottom: 16%;
  opacity: 0.7;
  animation: cloudDrift 70s linear -25s infinite;
}

.is-dark .horizon-cloud {
  background: rgba(99, 102, 241, 0.12);
}

/* ========== 主内容双栏布局 ========== */
.login-layout {
  position: relative;
  z-index: 10;
  height: 100%;
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
  padding: 32px 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 56px;
  box-sizing: border-box;

  @media (max-width: 1024px) {
    padding: 24px 32px;
    gap: 32px;
  }

  @media (max-width: 900px) {
    justify-content: center;
    padding: 20px 18px;
  }
}

.has-custom-bg .login-layout {
  justify-content: flex-end;
  @media (max-width: 900px) {
    justify-content: center;
  }
}

.layout-center .login-layout {
  justify-content: center;
}

.card-solid .container {
  background: var(--el-bg-color);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.feature-pills {
  margin-top: 22px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 500;
  color: #334155;
  background: rgba(255, 255, 255, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(10px);
}

.is-dark .pill {
  color: #d4d4d8;
  background: rgba(24, 24, 26, 0.72);
  border-color: rgba(255, 255, 255, 0.1);
}

/* 同格叠加容器：切换登录/注册时卡片尺寸完全不变 */
.auth-panels {
  display: grid;
}

.form-fields {
  grid-area: 1 / 1;
  display: flex;
  flex-direction: column;
  transition: opacity 0.22s ease, transform 0.22s ease;

  &.is-hidden {
    opacity: 0;
    pointer-events: none;
    visibility: hidden;
    transform: translateY(6px);
  }
}

.form-inputs {
  display: flex;
  flex-direction: column;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 12px;

  .el-input {
    margin-bottom: 0 !important;
  }
}

.register-fields .field-group {
  margin-bottom: 10px;
}

.field-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #475569;
  padding-left: 2px;
}

.is-dark .field-label {
  color: #94a3b8;
}

.form-actions {
  margin-top: auto;
  padding-top: 6px;
}

/* ========== 左侧极简品牌标语 ========== */
.brand-stage {
  flex: 1;
  max-width: 460px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  animation: stageIn 0.8s cubic-bezier(.2, .8, .2, 1) both;

  @media (max-width: 900px) {
    display: none;
  }
}

.brand-headline {
  margin: 0 0 12px;
  font-size: clamp(40px, 4.6vw, 56px);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.03em;
  background: linear-gradient(125deg, #0f172a 0%, #1d4ed8 55%, #6366f1 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.is-dark .brand-headline {
  background: linear-gradient(125deg, #f8fafc 0%, #93c5fd 55%, #a5b4fc 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.brand-tagline {
  margin: 0;
  font-size: 17px;
  font-weight: 400;
  letter-spacing: 0.04em;
  color: rgba(30, 41, 59, 0.72);
}

.is-dark .brand-tagline {
  color: rgba(226, 232, 240, 0.72);
}

/* ========== 右侧玻璃拟态登录卡片 ========== */
.form-wrapper {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 424px;
  max-width: 100%;
}

.container {
  width: 100%;
  box-sizing: border-box;
  padding: 36px 34px 30px;
  border-radius: 24px;
  background: v-bind(loginOpacity);
  backdrop-filter: blur(24px) saturate(160%);
  -webkit-backdrop-filter: blur(24px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.78);
  box-shadow:
    0 24px 60px -16px rgba(37, 99, 235, 0.18),
    0 8px 24px -8px rgba(15, 23, 42, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.85);
  display: flex;
  flex-direction: column;
  animation: panelIn 0.7s cubic-bezier(.2, .8, .2, 1) both;

  @media (max-width: 480px) {
    padding: 28px 22px 24px;
    border-radius: 20px;
  }
}

.is-dark .container {
  border-color: rgba(255, 255, 255, 0.1);
  box-shadow:
    0 28px 64px -16px rgba(0, 0, 0, 0.65),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.card-header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 24px;
}

.form-logo-wrap {
  width: 54px;
  height: 54px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.14), rgba(99, 102, 241, 0.16));
  border: 1px solid rgba(56, 189, 248, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 8px 20px -6px rgba(37, 99, 235, 0.28);
  transition: transform 0.3s ease;

  &:hover {
    transform: translateY(-2px) rotate(-3deg);
  }
}

.form-logo {
  width: 38px;
  height: 38px;
  object-fit: contain;
}

.title-group {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.form-title {
  font-weight: 700;
  font-size: 22px !important;
  letter-spacing: -0.02em;
  line-height: 1.25;
  color: var(--el-text-color-primary);
}

.form-desc {
  margin-top: 3px;
  font-size: 13px;
  color: var(--form-desc-color, #64748b);
}

/* 登录 / 注册 分段切换 */
.auth-tabs {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 4px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.05);
  margin-bottom: 20px;
}

.is-dark .auth-tabs {
  background: rgba(255, 255, 255, 0.06);
}

.auth-tab {
  position: relative;
  z-index: 2;
  height: 34px;
  border: none;
  background: transparent;
  font-size: 13.5px;
  font-weight: 600;
  color: #64748b;
  cursor: pointer;
  border-radius: 9px;
  transition: color 0.25s ease;

  &.active {
    color: #0f172a;
  }
}

.is-dark .auth-tab {
  color: #94a3b8;
  &.active {
    color: #f8fafc;
  }
}

.auth-tab-indicator {
  position: absolute;
  top: 4px;
  left: 4px;
  width: calc(50% - 4px);
  height: calc(100% - 8px);
  border-radius: 9px;
  background: #ffffff;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
  transition: transform 0.28s cubic-bezier(.25, .8, .25, 1);

  &.right {
    transform: translateX(100%);
  }
}

.is-dark .auth-tab-indicator {
  background: #27272a;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
}

/* 表单输入框与按钮 */
.container {
  .el-input {
    height: 42px;
    width: 100%;
    margin-bottom: 12px;

    :deep(.el-input__inner) {
      height: 40px;
      font-size: 14px;
    }
  }

  :deep(.el-input__wrapper) {
    border-radius: 12px;
    padding: 1px 14px;
    background: var(--el-bg-color);
    box-shadow: 0 0 0 1px rgba(148, 163, 184, 0.3) inset;
    transition: box-shadow 0.2s ease, background-color 0.2s ease;

    &:hover {
      box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.6) inset;
    }

    &.is-focus {
      box-shadow: 0 0 0 1.5px #2563eb inset, 0 0 0 4px rgba(37, 99, 235, 0.12);
    }
  }

  .email-input :deep(.el-input__wrapper) {
    border-radius: 12px 0 0 12px;
  }

  .btn {
    height: 44px;
    width: 100%;
    border-radius: 12px;
    font-size: 14.5px;
    font-weight: 600;
    letter-spacing: 0.01em;
  }

  .primary-btn.el-button--primary {
    position: relative;
    overflow: hidden;
    margin-top: 4px;
    border: none;
    background: linear-gradient(135deg, #38bdf8 0%, #2563eb 52%, #6366f1 100%);
    background-size: 180% 100%;
    box-shadow: 0 10px 22px -8px rgba(37, 99, 235, 0.55);
    transition: background-position 0.4s ease, transform 0.2s ease, box-shadow 0.25s ease;

    &::after {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.28) 50%, transparent 70%);
      transform: translateX(-100%);
      transition: transform 0.6s ease;
    }

    &:hover {
      background-position: 100% 0;
      transform: translateY(-1.5px);
      box-shadow: 0 14px 28px -8px rgba(37, 99, 235, 0.65);

      &::after {
        transform: translateX(100%);
      }
    }

    &:active {
      transform: translateY(0);
    }
  }

  .passkey-btn {
    margin-top: 10px !important;
    background: var(--el-bg-color);
    border: 1px solid rgba(148, 163, 184, 0.32);
    color: var(--el-text-color-primary);
    transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;

    &:hover {
      transform: translateY(-1px);
      border-color: rgba(37, 99, 235, 0.5);
      color: var(--el-color-primary);
      box-shadow: 0 6px 16px -6px rgba(37, 99, 235, 0.16);
    }
  }

  .oauth-group {
    margin-top: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .oauth-divider {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    color: #94a3b8;
    margin-bottom: 2px;

    &::before,
    &::after {
      content: "";
      flex: 1;
      height: 1px;
      background: rgba(148, 163, 184, 0.25);
    }
  }

  .oauth-btn {
    margin: 0 !important;
    background: var(--el-bg-color);
    border: 1px solid rgba(148, 163, 184, 0.28);
    transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;

    &:hover {
      transform: translateY(-1px);
      border-color: rgba(37, 99, 235, 0.45);
      box-shadow: 0 6px 16px -6px rgba(15, 23, 42, 0.12);
    }
  }

  .switch {
    margin-top: 20px;
    text-align: center;
    font-size: 13px;
    color: var(--form-desc-color, #64748b);

    span {
      color: #2563eb;
      font-weight: 600;
      cursor: pointer;
      margin-left: 4px;

      &:hover {
        text-decoration: underline;
      }
    }
  }
}

.is-dark .container .switch span {
  color: #60a5fa;
}

.domain-trigger {
  cursor: pointer;
  display: flex;
  align-items: center;
}

.domain-label {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.setting-icon {
  opacity: 0.7;
}

:deep(.el-input-group__append) {
  padding: 0 10px 0 12px !important;
  background: var(--el-bg-color);
  border-radius: 0 12px 12px 0;
  box-shadow: 0 1px 0 0 rgba(148, 163, 184, 0.3) inset,
              0 -1px 0 0 rgba(148, 163, 184, 0.3) inset,
              -1px 0 0 0 rgba(148, 163, 184, 0.3) inset;
}

:deep(.el-select-dropdown__item) {
  padding: 0 10px;
}

:deep(.bind-dialog) {
  width: 400px !important;
  @media (max-width: 440px) {
    width: calc(100% - 40px) !important;
    margin-right: 20px !important;
    margin-left: 20px !important;
  }
}

.bind-container {
  display: grid;
  grid-template-columns: 1fr;
  gap: 15px;
}

.github {
  position: fixed;
  width: 38px;
  height: 38px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 12px;
  color: #334155;
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(12px);
  bottom: 18px;
  right: 18px;
  z-index: 1000;
  border: 1px solid rgba(255, 255, 255, 0.85);
  box-shadow: 0 8px 20px -6px rgba(15, 23, 42, 0.16);
  cursor: pointer;
  transition: transform 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    color: #2563eb;
    transform: translateY(-2px);
    box-shadow: 0 12px 24px -6px rgba(37, 99, 235, 0.25);
  }
}

.is-dark .github {
  color: #d4d4d8;
  background: rgba(24, 24, 26, 0.78);
  border-color: rgba(255, 255, 255, 0.12);

  &:hover {
    color: #38bdf8;
  }
}

:deep(.el-button + .el-button) {
  margin: 0;
}

.register-turnstile {
  margin-bottom: 16px;
}

.select {
  position: absolute;
  right: 30px;
  width: 100px;
  opacity: 0;
  pointer-events: none;
  visibility: hidden;
}

.oauth-loading {
  position: fixed;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--loadding-background);
  left: 0;
  z-index: 20;
  top: 0;
  width: 100%;
  height: 100%;
}

.loading-show {
  transition: all 200ms ease 200ms;
  opacity: 1;
}

.loading-hide {
  pointer-events: none;
  transition: var(--loading-hide-transition);
  opacity: 0;
}

/* ========== Keyframes ========== */
@keyframes orbFloat1 {
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(48px, 32px) scale(1.08); }
}

@keyframes orbFloat2 {
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(-40px, -36px) scale(1.1); }
}

@keyframes orbFloat3 {
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(-28px, 38px) scale(1.06); }
}

@keyframes dashFlow {
  from { stroke-dashoffset: 0; }
  to { stroke-dashoffset: -320; }
}

@keyframes wingPulse {
  0%, 100% { transform: scaleY(1); }
  50% { transform: scaleY(0.76); }
}

@keyframes cloudDrift {
  from { transform: translateX(-220px); }
  to { transform: translateX(110vw); }
}

@keyframes twinkle {
  from { opacity: 0.35; }
  to { opacity: 0.9; }
}

@keyframes stageIn {
  from { opacity: 0; transform: translateY(18px); }
  to { opacity: 1; transform: none; }
}

@keyframes panelIn {
  from { opacity: 0; transform: translateY(20px) scale(0.985); }
  to { opacity: 1; transform: none; }
}

@media (prefers-reduced-motion: reduce) {
  #background-wrap *,
  .brand-stage,
  .container {
    animation: none !important;
  }
}

:deep(.twofa-dialog) {
  width: 400px !important;
  @media (max-width: 440px) {
    width: calc(100% - 36px) !important;
    margin-right: 18px !important;
    margin-left: 18px !important;
  }
}

.twofa-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.twofa-passkey-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px 8px 6px;
  text-align: center;
}

.twofa-icon-wrap {
  width: 58px;
  height: 58px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--el-color-primary);
  background: rgba(37, 99, 235, 0.1);
}

.twofa-tip {
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--regular-text-color);
}

.twofa-fallback-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.28);
  color: #b45309;
  font-size: 13px;
  line-height: 1.5;

  svg {
    flex-shrink: 0;
    margin-top: 2px;
  }
}

.is-dark .twofa-fallback-banner {
  color: #fbbf24;
}

.twofa-code-input {
  :deep(input) {
    text-align: center;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: 0.35em;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
}

.twofa-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>