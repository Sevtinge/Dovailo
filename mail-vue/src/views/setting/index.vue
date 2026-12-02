<template>
  <div class="settings-page">
    <el-scrollbar height="100%">
      <div class="box">
        <!-- 卡片 1：账户与安全 -->
        <section class="setting-card">
          <div class="card-header">
            <div class="card-heading">
              <Icon class="card-icon" icon="fluent:person-24-regular" width="18" height="18"/>
              <span class="title">{{$t('profile')}}</span>
            </div>
          </div>
          <div class="card-body">
            <!-- 个人资料头栏：圆形大头像 + 用户名/邮箱 + 更换头像 -->
            <div class="profile-hero">
              <div class="profile-identity">
                <div class="setting-avatar" @click="triggerAvatarSelect" :title="$t('changeAvatar')">
                  <img v-if="userAvatarUrl && !avatarLoadError" :src="userAvatarUrl" alt="" @error="avatarLoadError = true"/>
                  <span v-else>{{ formatInitial(userStore.user.email) }}</span>
                  <div class="avatar-hover-mask">
                    <Icon icon="fluent:camera-24-regular" width="18" height="18"/>
                  </div>
                </div>
                <div class="identity-text">
                  <div class="identity-name-row">
                    <template v-if="setNameShow">
                      <el-input v-model="accountName" size="small" class="name-input" @keyup.enter="setName"/>
                      <el-button size="small" type="primary" @click="setName">{{$t('save')}}</el-button>
                      <el-button size="small" @click="setNameShow = false">{{$t('cancel')}}</el-button>
                    </template>
                    <template v-else>
                      <span class="identity-name">{{ userStore.user.name }}</span>
                      <button type="button" class="inline-edit-btn" @click="showSetName">
                        <Icon icon="fluent:edit-16-regular" width="14" height="14"/>
                        <span>{{$t('change')}}</span>
                      </button>
                    </template>
                  </div>
                  <div class="identity-email">{{ userStore.user.email }}</div>
                </div>
              </div>
              <div class="avatar-actions">
                <el-button size="small" type="primary" plain :loading="avatarLoading" @click="triggerAvatarSelect">
                  {{$t('changeAvatar')}}
                </el-button>
                <el-button v-if="userAvatarUrl && !avatarLoadError" size="small" text type="danger" :loading="avatarLoading" @click="removeAvatar">
                  {{$t('removeAvatar')}}
                </el-button>
                <input ref="avatarInputRef" type="file" accept="image/*" class="avatar-file-input" @change="onAvatarChange"/>
              </div>
            </div>
          </div>
        </section>

        <!-- 卡片 2：安全设置（密码 + 通行密钥 + 两步验证） -->
        <section class="setting-card">
          <div class="card-header">
            <div class="card-heading">
              <Icon class="card-icon" icon="fluent:shield-lock-24-regular" width="18" height="18"/>
              <span class="title">{{$t('securitySettings')}}</span>
            </div>
          </div>
          <div class="card-body">
            <!-- 登录密码 -->
            <div class="security-section security-password-section">
              <div class="security-section-header no-bottom-gap">
                <div class="security-section-title">
                  <Icon class="security-sub-icon" icon="fluent:password-20-regular" width="16" height="16"/>
                  <span class="row-label">{{$t('password')}}</span>
                </div>
                <el-button size="small" @click="pwdShow = true">{{$t('changePwdBtn')}}</el-button>
              </div>
            </div>

            <!-- 通行密钥 -->
            <div class="security-section">
              <div class="security-section-header">
                <div class="security-section-title">
                  <Icon class="security-sub-icon" icon="fluent:key-20-regular" width="16" height="16"/>
                  <span class="row-label">{{$t('passkeyTitle')}}</span>
                </div>
                <el-button size="small" type="primary" :disabled="!passkeySupported" :loading="passkeyLoading" @click="addPasskey">
                  {{$t('passkeyAdd')}}
                </el-button>
              </div>
              <div class="security-section-desc">{{ passkeySupported ? $t('passkeyDesc') : $t('passkeyUnsupported') }}</div>
              <div class="passkey-list" v-if="passkeys.length">
                <div class="passkey-item" v-for="item in passkeys" :key="item.passkeyId">
                  <div class="passkey-badge">
                    <Icon icon="fluent:fingerprint-20-regular" width="18" height="18"/>
                  </div>
                  <div class="passkey-info">
                    <div class="passkey-name">{{ item.name || 'Passkey' }}</div>
                    <div class="passkey-meta">
                      {{ item.lastUsedTime ? `${$t('passkeyLastUsed')}: ${item.lastUsedTime}` : `${$t('passkeyCreatedAt')}: ${item.createTime}` }}
                    </div>
                  </div>
                  <el-button size="small" text type="danger" :loading="passkeyDeletingId === item.passkeyId" @click="removePasskey(item)">
                    {{$t('delete')}}
                  </el-button>
                </div>
              </div>
              <div class="passkey-empty-box" v-else-if="passkeySupported">
                <Icon icon="fluent:key-20-regular" width="18" height="18"/>
                <span>{{$t('passkeyEmpty')}}</span>
              </div>
            </div>

            <!-- 两步验证 (2FA) -->
            <div class="security-section">
              <div class="security-section-header">
                <div class="security-section-title">
                  <Icon class="security-sub-icon" icon="fluent:shield-checkmark-20-regular" width="16" height="16"/>
                  <span class="row-label">{{$t('twoFaTitle')}}</span>
                  <el-tag size="small" :type="totpEnabled ? 'success' : 'info'" effect="light">
                    {{ totpEnabled ? $t('twoFaEnabled') : $t('twoFaDisabled') }}
                  </el-tag>
                </div>
                <el-button
                  v-if="!totpEnabled"
                  size="small"
                  type="primary"
                  :loading="totpLoading"
                  @click="openTotpSetup"
                >
                  {{$t('twoFaEnableBtn')}}
                </el-button>
                <el-button
                  v-else
                  size="small"
                  type="danger"
                  plain
                  :loading="totpLoading"
                  @click="openTotpDisable"
                >
                  {{$t('twoFaDisableBtn')}}
                </el-button>
              </div>
              <div class="security-section-desc" :class="{ 'no-bottom-gap': !totpEnabled }">{{$t('twoFaDesc')}}</div>
              <div class="totp-enabled-box" v-if="totpEnabled">
                <div class="passkey-badge totp-badge">
                  <Icon icon="fluent:shield-checkmark-20-regular" width="18" height="18"/>
                </div>
                <div class="passkey-info">
                  <div class="passkey-name">{{$t('twoFaTitle')}}</div>
                  <div class="passkey-meta" v-if="totpEnableTime">
                    {{$t('twoFaEnabledAt')}}: {{ totpEnableTime }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 卡片 2.5：AI MCP 接入 -->
        <section class="setting-card">
          <div class="card-header">
            <div class="card-heading">
              <Icon class="card-icon" icon="fluent:bot-24-regular" width="18" height="18"/>
              <span class="title">{{$t('mcpTitle')}}</span>
            </div>
            <el-button size="small" type="primary" :loading="mcpLoading" @click="openCreateMcpToken">
              {{$t('mcpCreateToken')}}
            </el-button>
          </div>
          <div class="card-body">
            <div class="section-desc">{{$t('mcpDesc')}}</div>
            <div class="mcp-endpoint-box">
              <span class="mcp-endpoint-label">{{$t('mcpEndpoint')}}</span>
              <code class="mcp-endpoint-url">{{ mcpEndpointUrl }}</code>
              <el-button size="small" text type="primary" @click="copyText(mcpEndpointUrl)">{{$t('copy')}}</el-button>
            </div>
            <div class="passkey-list" v-if="mcpTokens.length" style="margin-top: 12px">
              <div class="passkey-item" v-for="item in mcpTokens" :key="item.tokenId">
                <div class="passkey-badge">
                  <Icon icon="fluent:plug-connected-20-regular" width="18" height="18"/>
                </div>
                <div class="passkey-info">
                  <div class="passkey-name">
                    {{ item.name || 'AI MCP' }}
                    <span class="mcp-prefix">{{ item.tokenPrefix }}</span>
                    <el-tag size="small" :type="item.scope === 'read_only' ? 'info' : 'success'" effect="plain" disable-transitions style="margin-left: 6px">
                      {{ item.scope === 'read_only' ? $t('mcpScopeReadOnly') : $t('mcpScopeReadWrite') }}
                    </el-tag>
                  </div>
                  <div class="passkey-meta">
                    {{ item.lastUsedTime ? `${$t('passkeyLastUsed')}: ${item.lastUsedTime}` : `${$t('passkeyCreatedAt')}: ${item.createTime}` }}
                  </div>
                </div>
                <el-button size="small" text type="danger" :loading="mcpDeletingId === item.tokenId" @click="removeMcpToken(item)">
                  {{$t('delete')}}
                </el-button>
              </div>
            </div>
            <div class="passkey-empty-box" v-else style="margin-top: 12px">
              <Icon icon="fluent:bot-20-regular" width="18" height="18"/>
              <span>{{$t('mcpTokenEmpty')}}</span>
            </div>
            <div class="setting-row mcp-audit-row">
              <div class="row-meta">
                <div class="row-label">{{$t('mcpAuditTitle')}}</div>
                <div class="row-desc">{{$t('mcpAuditDesc')}}</div>
              </div>
              <div class="mcp-audit-controls">
                <el-button size="small" plain @click="openMcpAuditDialog">{{$t('mcpAuditViewLogs')}}</el-button>
                <el-switch
                  v-model="mcpAuditEnabled"
                  :loading="mcpAuditSwitching"
                  @change="toggleMcpAudit"
                />
              </div>
            </div>
          </div>
        </section>

        <!-- 卡片 3：外观与语言 -->
        <section class="setting-card">
          <div class="card-header">
            <div class="card-heading">
              <Icon class="card-icon" icon="fluent:paint-brush-24-regular" width="18" height="18"/>
              <span class="title" id="theme-label">{{$t('personalization')}}</span>
            </div>
          </div>
          <div class="card-body">
            <div class="setting-row">
              <div class="row-meta">
                <div class="row-label">{{$t('preferredLanguage')}}</div>
              </div>
              <div class="row-action">
                <el-select
                    :model-value="langSelect"
                    class="language-select"
                    placeholder="Select"
                    @change="changeLang"
                >
                  <el-option label="中文" value="zh" @pointerdown.prevent.stop="changeLang('zh')"/>
                  <el-option label="English" value="en" @pointerdown.prevent.stop="changeLang('en')"/>
                </el-select>
              </div>
            </div>
            <div class="theme-block">
              <div class="row-label" style="margin-bottom: 12px">{{$t('themeStyle')}}</div>
              <ThemeSelector/>
            </div>
            <div class="setting-row" v-if="showUserThemeSwitcher">
              <div class="row-meta">
                <div class="row-label">{{$t('themePackageLabel')}}</div>
                <div class="row-desc">{{$t('themePackageDesc')}}</div>
              </div>
              <div class="row-action">
                <el-select
                  v-model="selectedCustomTheme"
                  class="language-select"
                  style="width: 180px"
                  @change="onUserThemeChange"
                >
                  <el-option :label="$t('themeFollowSite')" value="" />
                  <el-option :label="$t('themeBuiltinName')" :value="BUILTIN_THEME_ID" />
                  <el-option
                    v-for="item in availableCustomThemes"
                    :key="item.id"
                    :label="item.name"
                    :value="item.id"
                  />
                </el-select>
              </div>
            </div>
            <div class="theme-block accent-block">
              <div class="accent-header">
                <div class="row-label">{{$t('accentColor')}}</div>
                <div class="accent-meta">
                  <span class="accent-current-label">{{ currentAccentLabel }}</span>
                  <el-button
                    v-if="uiStore.accentColor && uiStore.accentColor !== 'blue'"
                    size="small"
                    text
                    type="primary"
                    @click="selectAccentColor('blue')"
                  >{{$t('reset')}}</el-button>
                </div>
              </div>
              <div class="accent-swatches" role="radiogroup" :aria-label="$t('accentColor')">
                <button
                  v-for="preset in accentPresets"
                  :key="preset.id"
                  type="button"
                  class="accent-swatch"
                  :class="{ active: activeAccentId === preset.id }"
                  :style="{
                    '--swatch-color': uiStore.dark ? preset.dark : preset.light,
                    backgroundColor: uiStore.dark ? preset.dark : preset.light
                  }"
                  :title="$t(preset.labelKey)"
                  :aria-label="$t(preset.labelKey)"
                  :aria-checked="activeAccentId === preset.id"
                  role="radio"
                  @click="selectAccentColor(preset.id)"
                >
                  <Icon v-if="activeAccentId === preset.id" icon="fluent:checkmark-16-filled" width="15" height="15"/>
                </button>
                <label
                  class="accent-swatch accent-swatch-custom"
                  :class="{ active: isCustomAccentActive }"
                  :style="isCustomAccentActive ? { '--swatch-color': customAccentHex, background: customAccentHex } : {}"
                  :title="$t('accentCustom')"
                >
                  <input
                    type="color"
                    class="accent-color-input"
                    :value="customAccentHex"
                    @input="onCustomAccentInput"
                  />
                  <Icon v-if="isCustomAccentActive" icon="fluent:checkmark-16-filled" width="15" height="15"/>
                  <Icon v-else icon="fluent:color-20-regular" width="16" height="16"/>
                </label>
              </div>
            </div>
            <div class="setting-row">
              <div class="row-meta">
                <div class="row-label">{{$t('darkModeCompat')}}</div>
                <div class="row-desc">{{$t('darkModeCompatDesc')}}</div>
              </div>
              <div class="row-action">
                <el-switch v-model="uiStore.darkEmailCompat"/>
              </div>
            </div>
          </div>
        </section>

        <!-- 卡片 4：通知与公告 -->
        <section class="setting-card">
          <div class="card-header">
            <div class="card-heading">
              <Icon class="card-icon" icon="fluent:alert-24-regular" width="18" height="18"/>
              <span class="title">{{$t('pushTitle')}}</span>
            </div>
          </div>
          <div class="card-body">
            <div class="setting-row">
              <div class="row-meta">
                <div class="row-label">{{$t('pushNewMail')}}</div>
                <div class="row-desc">{{ pushTip }}</div>
              </div>
              <div class="row-action">
                <el-switch
                    :model-value="pushState === PUSH_STATE.ON"
                    :loading="pushLoading"
                    :disabled="pushDisabled"
                    @change="changePush"
                />
              </div>
            </div>
            <div class="setting-row push-sub-row" v-if="pushState === PUSH_STATE.ON">
              <div class="row-meta">
                <div class="row-label">{{$t('pushShowEmail')}}</div>
                <div class="row-desc">{{$t('pushShowEmailDesc')}}</div>
              </div>
              <div class="row-action">
                <el-switch
                    :model-value="pushShowEmail"
                    :loading="pushShowEmailLoading"
                    @change="changePushShowEmail"
                />
              </div>
            </div>
            <div class="setting-row">
              <div class="row-meta">
                <div class="row-label">{{$t('noticeTitle')}}</div>
                <div class="row-desc">{{$t('noticeInfo')}}</div>
              </div>
              <div class="row-action">
                <el-button @click="uiStore.showNotice()">{{$t('viewNotice')}}</el-button>
              </div>
            </div>
          </div>
        </section>

        <!-- 卡片 5：删除账户（危险区） -->
        <section class="setting-card danger-card" v-perm="'my:delete'">
          <div class="card-header">
            <div class="card-heading">
              <Icon class="card-icon danger-icon" icon="fluent:warning-24-regular" width="18" height="18"/>
              <span class="title danger-title">{{$t('deleteUser')}}</span>
            </div>
          </div>
          <div class="card-body">
            <div class="setting-row">
              <div class="row-meta">
                <div class="row-desc danger-desc">{{$t('delAccountMsg')}}</div>
              </div>
              <div class="row-action">
                <el-button type="danger" plain @click="deleteConfirm">{{$t('deleteUserBtn')}}</el-button>
              </div>
            </div>
          </div>
        </section>

        <el-dialog v-model="pwdShow" :title="$t('changePassword')" width="360">
          <div class="update-pwd">
            <el-input type="password" show-password :placeholder="$t('newPassword')" v-model="form.password" autocomplete="off" @keyup.enter="submitPwd"/>
            <el-input type="password" show-password :placeholder="$t('confirmPassword')" v-model="form.newPwd" autocomplete="off" @keyup.enter="submitPwd"/>
            <el-button type="primary" :loading="setPwdLoading" @click="submitPwd">{{$t('save')}}</el-button>
          </div>
        </el-dialog>

        <el-dialog v-model="mcpCreateShow" :title="$t('mcpCreateToken')" width="400">
          <div class="update-pwd">
            <el-input v-model="mcpTokenName" :placeholder="$t('mcpTokenNamePlaceholder')" @keyup.enter="confirmCreateMcpToken"/>
            <div class="mcp-scope-box">
              <div class="mcp-scope-label">{{$t('mcpScopeLabel')}}</div>
              <el-radio-group v-model="mcpTokenScope">
                <el-radio value="read_write">{{$t('mcpScopeReadWrite')}}</el-radio>
                <el-radio value="read_only">{{$t('mcpScopeReadOnly')}}</el-radio>
              </el-radio-group>
            </div>
            <el-button type="primary" :loading="mcpLoading" @click="confirmCreateMcpToken">{{$t('confirm')}}</el-button>
          </div>
        </el-dialog>

        <el-dialog v-model="mcpAuditShow" :title="$t('mcpAuditLogTitle')" width="780" align-center>
          <div class="mcp-audit-dialog">
            <div class="mcp-audit-toolbar">
              <span class="mcp-audit-tip">{{$t('mcpAuditRetentionTip')}} ({{$t('mcpAuditTotal', { total: mcpAuditTotal })}})</span>
              <div class="mcp-audit-toolbar-btns">
                <el-input
                  v-model="mcpAuditToolFilter"
                  size="small"
                  clearable
                  :placeholder="$t('mcpAuditFilterTool')"
                  style="width: 160px"
                  @keyup.enter="loadMcpAuditLogs"
                  @clear="loadMcpAuditLogs"
                />
                <el-select v-model="mcpAuditStatusFilter" size="small" style="width: 96px" @change="loadMcpAuditLogs">
                  <el-option value="" :label="$t('mcpAuditFilterAll')" />
                  <el-option value="0" :label="$t('mcpAuditStatusOk')" />
                  <el-option value="1" :label="$t('mcpAuditStatusErr')" />
                </el-select>
                <el-button size="small" :loading="mcpAuditLoading" @click="loadMcpAuditLogs">{{$t('refresh')}}</el-button>
                <el-button size="small" type="danger" plain :disabled="!mcpAuditLogs.length" :loading="mcpAuditClearing" @click="handleClearMcpAuditLogs">{{$t('mcpAuditClear')}}</el-button>
              </div>
            </div>
            <el-table v-loading="mcpAuditLoading" :data="mcpAuditLogs" max-height="420" size="small" stripe>
              <el-table-column prop="createTime" :label="$t('mcpAuditColTime')" width="155" />
              <el-table-column prop="tokenName" :label="$t('mcpAuditColToken')" width="110" show-overflow-tooltip />
              <el-table-column prop="toolName" :label="$t('mcpAuditColTool')" width="150" show-overflow-tooltip />
              <el-table-column :label="$t('mcpAuditColStatus')" width="84">
                <template #default="{ row }">
                  <el-tag size="small" :type="row.status === 0 ? 'success' : 'danger'" disable-transitions>
                    {{ row.status === 0 ? $t('mcpAuditStatusOk') : $t('mcpAuditStatusErr') }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column :label="$t('mcpAuditColDetail')" min-width="180" show-overflow-tooltip>
                <template #default="{ row }">
                  <span>{{ row.status === 1 && row.errorMsg ? row.errorMsg : (row.argsSummary || '-') }}</span>
                </template>
              </el-table-column>
              <el-table-column :label="$t('mcpAuditColDuration')" width="78">
                <template #default="{ row }">
                  <span>{{ row.durationMs }}ms</span>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-dialog>

        <el-dialog v-model="mcpResultShow" :title="$t('mcpTokenCreatedTitle')" width="520">
          <div class="mcp-result-body">
            <div class="mcp-once-tip">{{$t('mcpTokenOnceTip')}}</div>
            <div class="mcp-token-box">
              <code>{{ createdMcpToken }}</code>
              <el-button size="small" type="primary" plain @click="copyText(createdMcpToken)">{{$t('copy')}}</el-button>
            </div>
            <pre class="mcp-json-code">{{ createdMcpConfigJson }}</pre>
            <el-button type="primary" style="width: 100%" @click="copyText(createdMcpConfigJson)">{{$t('mcpCopyConfig')}}</el-button>
          </div>
        </el-dialog>

        <AvatarCropper
          v-model:visible="avatarCropVisible"
          :file="avatarCropFile"
          :submitting="avatarLoading"
          @confirm="handleAvatarCropConfirm"
        />

        <el-dialog v-model="totpSetupVisible" :title="$t('twoFaSetupTitle')" width="440" align-center>
          <div class="totp-dialog-body">
            <div class="totp-step-tip">{{$t('twoFaSetupStep1')}}</div>
            <div class="totp-qr-wrap" v-if="totpQrDataUrl">
              <img :src="totpQrDataUrl" alt="2FA QR Code" class="totp-qr-img"/>
            </div>
            <div class="totp-manager-actions" v-if="totpSetupData.otpauthUrl">
              <a :href="totpSetupData.otpauthUrl" class="totp-otpauth-link">
                <el-button type="primary" plain size="small" style="width: 100%">
                  <Icon icon="fluent:key-20-regular" width="15" height="15" style="margin-right: 6px"/>
                  {{$t('twoFaOpenManager')}}
                </el-button>
              </a>
            </div>
            <div class="totp-secret-box" v-if="totpSetupData.secret">
              <div class="totp-secret-label">{{$t('twoFaSecretLabel')}}</div>
              <div class="totp-secret-row">
                <code class="totp-secret-code">{{ formattedTotpSecret }}</code>
                <el-button size="small" text type="primary" @click="copyText(totpSetupData.secret)">{{$t('copy')}}</el-button>
              </div>
            </div>
            <div class="totp-step-tip">{{$t('twoFaSetupStep2')}}</div>
            <el-input
              v-model="totpVerifyCode"
              maxlength="6"
              inputmode="numeric"
              autocomplete="one-time-code"
              :placeholder="$t('twoFaCodePlaceholder')"
              @input="totpVerifyCode = totpVerifyCode.replace(/\D/g, '').slice(0, 6)"
              @keyup.enter="confirmEnableTotp"
            />
            <el-button
              type="primary"
              style="width: 100%"
              :loading="totpSubmitting"
              @click="confirmEnableTotp"
            >
              {{$t('twoFaVerifyAndEnable')}}
            </el-button>
          </div>
        </el-dialog>

        <el-dialog v-model="totpDisableVisible" :title="$t('twoFaDisableTitle')" width="380" align-center>
          <div class="totp-dialog-body">
            <div class="totp-step-tip">{{$t('twoFaDisableTip')}}</div>
            <el-input
              v-model="totpDisableCode"
              maxlength="6"
              inputmode="numeric"
              autocomplete="one-time-code"
              :placeholder="$t('twoFaCodePlaceholder')"
              @input="totpDisableCode = totpDisableCode.replace(/\D/g, '').slice(0, 6)"
              @keyup.enter="confirmDisableTotp"
            />
            <el-button
              type="danger"
              style="width: 100%"
              :loading="totpSubmitting"
              @click="confirmDisableTotp"
            >
              {{$t('twoFaDisableConfirmBtn')}}
            </el-button>
          </div>
        </el-dialog>
      </div>
    </el-scrollbar>
  </div>
</template>
<script setup>
import {computed, onMounted, reactive, ref, watch, defineOptions} from 'vue'
import {Icon} from "@iconify/vue";
import {resetPassword, userDelete, setAvatar, deleteAvatar, mcpTokenList, mcpTokenCreate, mcpTokenDelete, mcpAuditConfigGet, mcpAuditConfigSet, mcpAuditLogsList, mcpAuditLogsClear} from "@/request/my.js";
import {cvtR2Url} from "@/utils/convert.js";
import {useUserStore} from "@/store/user.js";
import router from "@/router/index.js";
import {accountSetName} from "@/request/account.js";
import {useAccountStore} from "@/store/account.js";
import {useI18n} from "vue-i18n";
import {useSettingStore} from "@/store/setting.js";
import {useUiStore} from "@/store/ui.js";
import ThemeSelector from "@/components/theme-selector/index.vue";
import AvatarCropper from "@/components/avatar-cropper/index.vue";
import {ACCENT_PRESETS, DEFAULT_ACCENT_COLOR, isCustomHexAccent} from "@/utils/theme-color.js";
import {BUILTIN_THEME_ID, applyActiveTheme} from "@/theme/runtime.js";
import {setUiTheme} from "@/request/my.js";
import QRCode from "qrcode";
import {totpStatus, totpSetup, totpEnable, totpDisable} from "@/request/totp.js";
import {PUSH_STATE, clearLocalPush, disablePush, enablePush, getPushState, getPushShowEmail, setPushShowEmail} from "@/push/push.js";
import {passkeyList, passkeyRegisterOptions, passkeyRegisterVerify, passkeyDelete} from "@/request/passkey.js";
import {isPasskeySupported, createPasskeyCredential, getDefaultPasskeyName} from "@/utils/passkey.js";

const { t } = useI18n()
const accountStore = useAccountStore()
const settingStore = useSettingStore()
const uiStore = useUiStore()
const userStore = useUserStore();
const setPwdLoading = ref(false)
const setNameShow = ref(false)
const accountName = ref(null)
const langSelect = ref(settingStore.lang)
const avatarInputRef = ref(null)
const avatarLoading = ref(false)

const avatarLoadError = ref(false)

const accentPresets = ACCENT_PRESETS
const activeAccentId = computed(() => uiStore.accentColor || DEFAULT_ACCENT_COLOR)
const isCustomAccentActive = computed(() => isCustomHexAccent(activeAccentId.value))
const customAccentHex = computed(() => (isCustomAccentActive.value ? activeAccentId.value : '#2563EB'))
const currentAccentLabel = computed(() => {
  const matched = accentPresets.find(item => item.id === activeAccentId.value)
  if (matched) return t(matched.labelKey)
  if (isCustomAccentActive.value) return `${t('accentCustom')} ${activeAccentId.value.toUpperCase()}`
  return t('accentBlue')
})

function selectAccentColor(value) {
  uiStore.accentColor = value || DEFAULT_ACCENT_COLOR
}

function onCustomAccentInput(event) {
  const val = String(event?.target?.value || '').trim().toUpperCase()
  if (isCustomHexAccent(val)) {
    uiStore.accentColor = val
  }
}

const availableCustomThemes = computed(() => {
  const cfg = settingStore.settings?.themeConfig
  return Array.isArray(cfg?.themes) ? cfg.themes : []
})

const showUserThemeSwitcher = computed(() => {
  const cfg = settingStore.settings?.themeConfig
  return cfg?.allowUserSwitch !== false && availableCustomThemes.value.length > 0
})

const selectedCustomTheme = computed({
  get: () => uiStore.customThemeId || '',
  set: (val) => {
    uiStore.customThemeId = val || ''
  }
})

async function onUserThemeChange(val) {
  const nextVal = val || ''
  uiStore.customThemeId = nextVal
  await applyActiveTheme({ force: true })
  if (localStorage.getItem('token')) {
    setUiTheme(nextVal).catch(() => {})
  }
}
const userAvatarUrl = computed(() => {
  return userStore.user.avatar ? cvtR2Url(userStore.user.avatar) : ''
})
watch(userAvatarUrl, () => {
  avatarLoadError.value = false
})

function formatInitial(email) {
  return email ? email[0].toUpperCase() : ''
}

function triggerAvatarSelect() {
  if (avatarLoading.value) return
  avatarInputRef.value?.click()
}

const avatarCropVisible = ref(false)
const avatarCropFile = ref(null)

function onAvatarChange(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    ElMessage({
      message: t('avatarInvalidType'),
      type: 'warning',
      plain: true,
    })
    return
  }
  avatarCropFile.value = file
  avatarCropVisible.value = true
}

async function handleAvatarCropConfirm(webpDataUrl) {
  if (avatarLoading.value) return
  avatarLoading.value = true
  try {
    const avatarKey = await setAvatar(webpDataUrl)
    userStore.user.avatar = avatarKey
    avatarCropVisible.value = false
    avatarCropFile.value = null
    ElMessage({
      message: t('saveSuccessMsg'),
      type: 'success',
      plain: true,
    })
  } catch (e) {
    if (!e?.code) {
      ElMessage({
        message: t('avatarUploadFail'),
        type: 'error',
        plain: true,
      })
    }
  } finally {
    avatarLoading.value = false
  }
}

async function removeAvatar() {
  if (avatarLoading.value) return
  avatarLoading.value = true
  try {
    await deleteAvatar()
    userStore.user.avatar = ''
    ElMessage({
      message: t('saveSuccessMsg'),
      type: 'success',
      plain: true,
    })
  } finally {
    avatarLoading.value = false
  }
}

defineOptions({
  name: 'setting'
})

// 新邮件通知（Web Push）。状态为空表示还在检测。
const pushState = ref('')
const pushLoading = ref(false)
const pushShowEmail = ref(false)
const pushShowEmailLoading = ref(false)

const totpEnabled = ref(false)
const totpEnableTime = ref('')
const totpLoading = ref(false)
const totpSubmitting = ref(false)
const totpSetupVisible = ref(false)
const totpDisableVisible = ref(false)
const totpSetupData = reactive({
  secret: '',
  otpauthUrl: '',
  issuer: '',
  accountName: ''
})
const totpQrDataUrl = ref('')
const totpVerifyCode = ref('')
const totpDisableCode = ref('')

const formattedTotpSecret = computed(() => {
  return String(totpSetupData.secret || '').replace(/(.{4})/g, '$1 ').trim()
})
const passkeySupported = isPasskeySupported()
const passkeys = ref([])
const passkeyLoading = ref(false)
const passkeyDeletingId = ref(null)

const mcpTokens = ref([])
const mcpLoading = ref(false)
const mcpDeletingId = ref(null)
const mcpCreateShow = ref(false)
const mcpTokenName = ref('')
const mcpTokenScope = ref('read_write')
const mcpResultShow = ref(false)
const createdMcpToken = ref('')
const mcpAuditEnabled = ref(false)
const mcpAuditSwitching = ref(false)
const mcpAuditShow = ref(false)
const mcpAuditLoading = ref(false)
const mcpAuditClearing = ref(false)
const mcpAuditLogs = ref([])
const mcpAuditTotal = ref(0)
const mcpAuditStatusFilter = ref('')
const mcpAuditToolFilter = ref('')

const mcpEndpointUrl = computed(() => {
  const base = import.meta.env.VITE_BASE_URL || '/api'
  if (base.startsWith('http://') || base.startsWith('https://')) {
    return base.replace(/\/$/, '') + '/mcp'
  }
  return `${window.location.origin}${base.replace(/\/$/, '')}/mcp`
})

const createdMcpConfigJson = computed(() => JSON.stringify({
  mcpServers: {
    dovailo: {
      url: mcpEndpointUrl.value,
      headers: {
        Authorization: `Bearer ${createdMcpToken.value}`
      }
    }
  }
}, null, 2))

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage({
      message: t('copySuccessMsg'),
      type: 'success',
      plain: true,
    })
  } catch {
    ElMessage({
      message: t('copyFailMsg'),
      type: 'error',
      plain: true,
    })
  }
}

async function loadMcpTokens() {
  try {
    mcpTokens.value = await mcpTokenList() || []
  } catch {
    mcpTokens.value = []
  }
}

function openCreateMcpToken() {
  mcpTokenName.value = ''
  mcpTokenScope.value = 'read_write'
  mcpCreateShow.value = true
}

async function confirmCreateMcpToken() {
  if (mcpLoading.value) return
  mcpLoading.value = true
  try {
    const res = await mcpTokenCreate(mcpTokenName.value.trim() || 'AI MCP', mcpTokenScope.value)
    createdMcpToken.value = res.token
    mcpTokens.value.unshift({
      tokenId: res.tokenId,
      name: res.name,
      tokenPrefix: res.tokenPrefix,
      scope: res.scope || 'read_write',
      createTime: res.createTime,
      lastUsedTime: res.lastUsedTime
    })
    mcpCreateShow.value = false
    mcpResultShow.value = true
  } finally {
    mcpLoading.value = false
  }
}

async function loadMcpAuditConfig() {
  try {
    const res = await mcpAuditConfigGet()
    mcpAuditEnabled.value = Boolean(res?.enabled)
  } catch {
    mcpAuditEnabled.value = false
  }
}

async function toggleMcpAudit(val) {
  if (mcpAuditSwitching.value) return
  mcpAuditSwitching.value = true
  try {
    const res = await mcpAuditConfigSet(Boolean(val))
    mcpAuditEnabled.value = Boolean(res?.enabled)
    ElMessage({
      message: mcpAuditEnabled.value ? t('mcpAuditEnabledMsg') : t('mcpAuditDisabledMsg'),
      type: 'success',
      plain: true,
    })
  } catch {
    mcpAuditEnabled.value = !val
  } finally {
    mcpAuditSwitching.value = false
  }
}

async function loadMcpAuditLogs() {
  mcpAuditLoading.value = true
  try {
    const params = { limit: 100 }
    if (mcpAuditStatusFilter.value !== '') params.status = mcpAuditStatusFilter.value
    if (mcpAuditToolFilter.value.trim()) params.toolName = mcpAuditToolFilter.value.trim()
    const res = await mcpAuditLogsList(params)
    mcpAuditLogs.value = res?.list || []
    mcpAuditTotal.value = Number(res?.total || 0)
  } catch {
    mcpAuditLogs.value = []
    mcpAuditTotal.value = 0
  } finally {
    mcpAuditLoading.value = false
  }
}

function openMcpAuditDialog() {
  mcpAuditShow.value = true
  loadMcpAuditLogs()
}

function handleClearMcpAuditLogs() {
  ElMessageBox.confirm(t('mcpAuditClearConfirm'), {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning',
  }).then(async () => {
    mcpAuditClearing.value = true
    try {
      await mcpAuditLogsClear()
      mcpAuditLogs.value = []
      mcpAuditTotal.value = 0
      ElMessage({
        message: t('mcpAuditClearSuccess'),
        type: 'success',
        plain: true,
      })
    } finally {
      mcpAuditClearing.value = false
    }
  }).catch(() => {})
}

function removeMcpToken(item) {
  ElMessageBox.confirm(t('mcpDeleteConfirm'), {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning',
  }).then(async () => {
    mcpDeletingId.value = item.tokenId
    try {
      await mcpTokenDelete(item.tokenId)
      mcpTokens.value = mcpTokens.value.filter(tItem => tItem.tokenId !== item.tokenId)
      ElMessage({
        message: t('mcpDeleteSuccess'),
        type: 'success',
        plain: true,
      })
    } finally {
      mcpDeletingId.value = null
    }
  }).catch(() => {})
}

async function loadPasskeys() {
  try {
    passkeys.value = await passkeyList() || []
  } catch {
    passkeys.value = []
  }
}

async function addPasskey() {
  if (!passkeySupported || passkeyLoading.value) return
  passkeyLoading.value = true
  try {
    const { challengeId, publicKey } = await passkeyRegisterOptions()
    const credential = await createPasskeyCredential(publicKey)
    const created = await passkeyRegisterVerify({
      challengeId,
      credential,
      name: getDefaultPasskeyName()
    })
    passkeys.value.unshift(created)
    ElMessage({
      message: t('passkeyAddSuccess'),
      type: 'success',
      plain: true,
    })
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

function removePasskey(item) {
  ElMessageBox.confirm(t('passkeyDeleteConfirm'), {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning',
  }).then(async () => {
    passkeyDeletingId.value = item.passkeyId
    try {
      await passkeyDelete(item.passkeyId)
      passkeys.value = passkeys.value.filter(p => p.passkeyId !== item.passkeyId)
      ElMessage({
        message: t('passkeyDeleteSuccess'),
        type: 'success',
        plain: true,
      })
    } finally {
      passkeyDeletingId.value = null
    }
  }).catch(() => {})
}

const pushDisabled = computed(() => ![PUSH_STATE.ON, PUSH_STATE.OFF].includes(pushState.value))

const pushTip = computed(() => {
  const tips = {
    [PUSH_STATE.NEED_INSTALL]: t('pushNeedInstall'),
    [PUSH_STATE.DENIED]: t('pushDenied'),
    [PUSH_STATE.UNSUPPORTED]: t('pushUnsupported'),
  }
  return tips[pushState.value] || t('pushDesc')
})

async function loadTotpStatus() {
  try {
    const res = await totpStatus()
    totpEnabled.value = Boolean(res?.enabled)
    totpEnableTime.value = res?.enableTime || ''
  } catch {
    totpEnabled.value = false
    totpEnableTime.value = ''
  }
}

async function openTotpSetup() {
  if (totpLoading.value) return
  totpLoading.value = true
  try {
    const res = await totpSetup()
    totpSetupData.secret = res.secret
    totpSetupData.otpauthUrl = res.otpauthUrl
    totpSetupData.issuer = res.issuer
    totpSetupData.accountName = res.accountName
    totpVerifyCode.value = ''
    totpQrDataUrl.value = await QRCode.toDataURL(res.otpauthUrl, {
      width: 210,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    })
    totpSetupVisible.value = true
  } finally {
    totpLoading.value = false
  }
}

async function confirmEnableTotp() {
  if (totpSubmitting.value) return
  if (!/^\d{6}$/.test(totpVerifyCode.value)) {
    ElMessage({
      message: t('twoFaCodeRequired'),
      type: 'warning',
      plain: true,
    })
    return
  }
  totpSubmitting.value = true
  try {
    const res = await totpEnable(totpVerifyCode.value)
    totpEnabled.value = Boolean(res?.enabled)
    totpEnableTime.value = res?.enableTime || ''
    totpSetupVisible.value = false
    totpVerifyCode.value = ''
    ElMessage({
      message: t('twoFaEnableSuccess'),
      type: 'success',
      plain: true,
    })
  } finally {
    totpSubmitting.value = false
  }
}

function openTotpDisable() {
  totpDisableCode.value = ''
  totpDisableVisible.value = true
}

async function confirmDisableTotp() {
  if (totpSubmitting.value) return
  if (!/^\d{6}$/.test(totpDisableCode.value)) {
    ElMessage({
      message: t('twoFaCodeRequired'),
      type: 'warning',
      plain: true,
    })
    return
  }
  totpSubmitting.value = true
  try {
    await totpDisable(totpDisableCode.value)
    totpEnabled.value = false
    totpEnableTime.value = ''
    totpDisableVisible.value = false
    totpDisableCode.value = ''
    ElMessage({
      message: t('twoFaDisableSuccess'),
      type: 'success',
      plain: true,
    })
  } finally {
    totpSubmitting.value = false
  }
}

async function changePushShowEmail(value) {
  if (pushShowEmailLoading.value) return
  pushShowEmailLoading.value = true
  try {
    pushShowEmail.value = await setPushShowEmail(value)
    ElMessage({
      message: pushShowEmail.value ? t('pushShowEmailEnabledMsg') : t('pushShowEmailDisabledMsg'),
      type: 'success',
      plain: true,
    })
  } finally {
    pushShowEmailLoading.value = false
  }
}

onMounted(async () => {
  pushState.value = await getPushState()
  if (pushState.value === PUSH_STATE.ON) {
    pushShowEmail.value = await getPushShowEmail()
  }
  loadPasskeys()
  loadTotpStatus()
  loadMcpTokens()
  loadMcpAuditConfig()
})

// 不能在 enablePush 之前 await 任何东西：iOS 要求权限弹窗由点击直接触发。
async function changePush(value) {
  if (pushLoading.value) return
  pushLoading.value = true
  try {
    if (value) {
      pushState.value = await enablePush()
      if (pushState.value === PUSH_STATE.ON) {
        pushShowEmail.value = await getPushShowEmail()
        ElMessage({
          message: t('pushEnabledMsg'),
          type: 'success',
          plain: true,
        })
      }
    } else {
      await disablePush()
      pushState.value = PUSH_STATE.OFF
    }
  } catch (e) {
    console.error(e)
    // 接口报错已由请求拦截器提示（带 code），这里只提示浏览器侧的失败。
    if (!e?.code) {
      ElMessage({
        message: t('pushFailMsg'),
        type: 'error',
        plain: true,
      })
    }
    pushState.value = await getPushState()
  } finally {
    pushLoading.value = false
  }
}

function showSetName() {
  accountName.value = userStore.user.name
  setNameShow.value = true
}

function setName() {

  if (!accountName.value) {
    ElMessage({
      message: t('emptyUserNameMsg'),
      type: 'error',
      plain: true,
    })
    return;
  }

  setNameShow.value = false
  let name = accountName.value

  if (name === userStore.user.name) {
    return
  }

  userStore.user.name = accountName.value

  accountSetName(userStore.user.account.accountId,name).then(() => {
    ElMessage({
      message: t('saveSuccessMsg'),
      type: 'success',
      plain: true,
    })

    accountStore.changeUserAccountName = name

  }).catch(() => {
    userStore.user.name = name
  })
}

function changeLang(lang) {
  let setting = {}
  try {
    setting = JSON.parse(localStorage.getItem('setting') || '{}')
  } catch (e) {
    setting = {}
  }
  localStorage.setItem('setting', JSON.stringify({...setting, lang}))
  window.location.reload()
}

const pwdShow = ref(false)
const form = reactive({
  password: '',
  newPwd: '',
})

const deleteConfirm = () => {
  ElMessageBox.confirm(t('delAccountConfirm'), {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning'
  }).then(() => {
    userDelete().then(() => {
      clearLocalPush()
      localStorage.removeItem('token');
      router.replace('/login');
      ElMessage({
        message: t('delSuccessMsg'),
        type: 'success',
        plain: true,
      })
    })
  })
}


function submitPwd() {

  if (setPwdLoading.value) return

  if (!form.password) {
    ElMessage({
      message: t('emptyPwdMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  if (form.password.length < 6) {
    ElMessage({
      message: t('pwdLengthMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  if (form.password !== form.newPwd) {
    ElMessage({
      message: t('confirmPwdFailMsg'),
      type: 'error',
      plain: true,
    })
    return
  }

  setPwdLoading.value = true
  resetPassword(form.password).then(() => {
    ElMessage({
      message: t('saveSuccessMsg'),
      type: 'success',
      plain: true,
    })
    pwdShow.value = false
    setPwdLoading.value = false
    form.password = ''
    form.newPwd = ''
  }).catch(() => {
    setPwdLoading.value = false
  })

}

</script>
<style scoped lang="scss">
.settings-page {
  height: 100%;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  background: var(--settings-page-background);
}

.box {
  max-width: 860px;
  width: 100%;
  margin: 0 auto;
  padding: 24px 24px 44px;
  display: flex;
  flex-direction: column;
  gap: 18px;

  @media (max-width: 767px) {
    padding: 16px 14px 32px;
    gap: 14px;
  }
}

.setting-card {
  background: var(--el-bg-color);
  border: 1px solid var(--light-border-color);
  border-radius: 16px;
  box-shadow: 0 4px 18px -8px rgba(15, 23, 42, 0.06);
  overflow: hidden;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 22px;
  border-bottom: 1px solid var(--light-border-color);

  @media (max-width: 767px) {
    padding: 14px 16px;
  }
}

.card-heading {
  display: inline-flex;
  align-items: center;
  gap: 9px;
}

.card-icon {
  color: var(--el-color-primary);
  flex-shrink: 0;
}

.title {
  font-size: 15px;
  font-weight: 700;
  color: var(--el-text-color-primary);
  letter-spacing: -0.01em;
}

.card-body {
  padding: 6px 22px 18px;
  display: flex;
  flex-direction: column;

  @media (max-width: 767px) {
    padding: 6px 16px 16px;
  }
}

/* 个人资料头栏 */
.profile-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0 4px;

  @media (max-width: 600px) {
    gap: 10px;
    padding: 10px 0 2px;
  }
}

.profile-identity {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  flex: 1;

  @media (max-width: 600px) {
    gap: 12px;
  }
}

.setting-avatar {
  position: relative;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  font-weight: 700;
  color: var(--el-color-primary);
  background: rgba(var(--accent-rgb), 0.14);
  border: 2px solid rgba(var(--accent-rgb), 0.28);
  transition: transform 0.2s ease, box-shadow 0.2s ease;

  @media (max-width: 600px) {
    width: 48px;
    height: 48px;
    font-size: 18px;
  }

  &:hover {
    transform: scale(1.03);
    box-shadow: 0 8px 20px -6px rgba(var(--accent-rgb), 0.35);

    .avatar-hover-mask {
      opacity: 1;
    }
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

.avatar-hover-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.identity-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.identity-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.identity-name {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.25;
  color: var(--el-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 260px;

  @media (max-width: 600px) {
    font-size: 15px;
    max-width: 100%;
  }
}

.name-input {
  width: 170px;

  @media (max-width: 600px) {
    width: 125px;
  }
}

.inline-edit-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 26px;
  padding: 0 10px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1;
  font-weight: 500;
  color: var(--el-color-primary);
  background: rgba(var(--accent-rgb), 0.1);
  cursor: pointer;
  flex-shrink: 0;
  vertical-align: middle;
  transition: background-color 0.15s ease;

  :deep(svg) {
    display: block;
    flex-shrink: 0;
  }

  span {
    line-height: 1;
  }

  &:hover {
    background: rgba(var(--accent-rgb), 0.18);
  }
}

.identity-email {
  font-size: 13px;
  color: var(--secondary-text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.avatar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;

  @media (max-width: 600px) {
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;

    .el-button + .el-button {
      margin-left: 0;
    }
  }
}

.avatar-file-input {
  display: none;
}

/* 通用设置行 */
.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 15px 0;
  border-bottom: 1px solid var(--light-border-color);

  &:last-child {
    border-bottom: none;
    padding-bottom: 2px;
  }
}

.row-meta {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.row-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.row-desc {
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--secondary-text-color);
}

.row-action {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.language-select {
  width: 120px;
}

.theme-block {
  padding: 15px 0;
  border-bottom: 1px solid var(--light-border-color);
}

/* 安全设置（通行密钥 + 两步验证） */
.security-section {
  padding: 15px 0;
  border-bottom: 1px solid var(--light-border-color);

  &:last-child {
    border-bottom: none;
    padding-bottom: 2px;
  }
}

.security-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;

  &.no-bottom-gap {
    margin-bottom: 0;
  }
}

.security-section-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex-wrap: wrap;
}

.security-sub-icon {
  color: var(--el-color-primary);
  flex-shrink: 0;
}

.security-section-desc {
  margin-bottom: 12px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--secondary-text-color);

  &.no-bottom-gap {
    margin-bottom: 0;
  }
}

.section-desc {
  padding-top: 12px;
  margin-bottom: 14px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--secondary-text-color);
}

.passkey-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.passkey-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--extra-light-fill);
  border: 1px solid var(--light-border-color);
}

.passkey-badge {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--el-color-primary);
  background: rgba(var(--accent-rgb), 0.12);
  flex-shrink: 0;
}

.passkey-info {
  min-width: 0;
  flex: 1;
}

.passkey-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.passkey-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--secondary-text-color);
}

.passkey-empty-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px dashed var(--light-border-color);
  background: var(--extra-light-fill);
  color: var(--secondary-text-color);
  font-size: 13px;
}

/* 危险操作卡片 */
.danger-card {
  border-color: rgba(239, 68, 68, 0.25);
}

.danger-icon,
.danger-title {
  color: #ef4444;
}

.danger-desc {
  color: var(--regular-text-color);
}

.update-pwd {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* AI MCP 接入 */
.mcp-endpoint-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--extra-light-fill);
  border: 1px solid var(--light-border-color);
  flex-wrap: wrap;
}

.mcp-endpoint-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--regular-text-color);
  flex-shrink: 0;
}

.mcp-endpoint-url {
  flex: 1;
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  color: var(--el-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mcp-prefix {
  margin-left: 8px;
  padding: 1px 6px;
  border-radius: 5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--secondary-text-color);
  background: var(--base-fill);
}

.mcp-result-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mcp-once-tip {
  font-size: 13px;
  color: #d97706;
  line-height: 1.5;
}

.mcp-token-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--extra-light-fill);
  border: 1px solid var(--light-border-color);

  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12.5px;
    word-break: break-all;
    color: var(--el-text-color-primary);
  }
}

.mcp-json-code {
  margin: 0;
  padding: 12px 14px;
  border-radius: 10px;
  background: #1A1A1C;
  border: 1px solid var(--light-border-color);
  color: #e2e8f0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  overflow-x: auto;
}

/* 新邮件通知子开关 */
.push-sub-row {
  padding-left: 16px;
  border-left: 2px solid rgba(var(--accent-rgb), 0.32);
  margin-top: -2px;
}

.accent-block {
  padding-top: 14px;
  border-top: 1px solid var(--light-border-color);
}

.accent-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.accent-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.accent-current-label {
  font-size: 12.5px;
  color: var(--secondary-text-color);
}

.accent-swatches {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 11px;

  @media (max-width: 767px) {
    gap: 9px;
  }
}

.accent-swatch {
  position: relative;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.16);
  transition: transform 0.16s ease, box-shadow 0.18s ease;

  &:hover {
    transform: scale(1.08);
  }

  &:active {
    transform: scale(0.92);
  }

  &.active {
    box-shadow: 0 0 0 2px var(--el-bg-color), 0 0 0 4px var(--swatch-color, var(--el-color-primary));
  }
}

.accent-swatch-custom {
  background: conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444);
  color: #ffffff;
  overflow: hidden;
}

.accent-color-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
  width: 100%;
  height: 100%;
}

/* 两步验证 (2FA) */
.totp-enabled-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--extra-light-fill);
  border: 1px solid var(--light-border-color);
}

.totp-badge {
  color: #16a34a;
  background: rgba(22, 163, 74, 0.12);
}

.totp-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.totp-step-tip {
  font-size: 13px;
  line-height: 1.55;
  color: var(--regular-text-color);
}

.totp-qr-wrap {
  display: flex;
  justify-content: center;
  padding: 12px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid var(--light-border-color);
  align-self: center;
}

.totp-qr-img {
  display: block;
  width: 210px;
  height: 210px;
}

.totp-otpauth-link {
  display: block;
  text-decoration: none;
}

.totp-secret-box {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--extra-light-fill);
  border: 1px solid var(--light-border-color);
}

.totp-secret-label {
  font-size: 12px;
  color: var(--secondary-text-color);
  margin-bottom: 4px;
}

.totp-secret-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.totp-secret-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--el-text-color-primary);
  word-break: break-all;
}

.mcp-audit-row {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--light-border-color);
}

.mcp-audit-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.mcp-scope-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.mcp-scope-label {
  font-size: 13px;
  color: var(--secondary-text-color);
}

.mcp-audit-dialog {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mcp-audit-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.mcp-audit-tip {
  font-size: 12.5px;
  color: var(--secondary-text-color);
}

.mcp-audit-toolbar-btns {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

@media (max-width: 767px) {
  .box {
    padding-bottom: calc(96px + var(--safe-bottom)) !important;
  }
}

@media (max-width: 640px) {
  .mcp-endpoint-box {
    flex-wrap: wrap;
    gap: 6px;
  }

  .mcp-endpoint-url {
    width: 100%;
    word-break: break-all;
  }

  .mcp-audit-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .mcp-audit-controls {
    width: 100%;
    justify-content: space-between;
  }

  .mcp-audit-toolbar-btns {
    width: 100%;
  }
}
</style>