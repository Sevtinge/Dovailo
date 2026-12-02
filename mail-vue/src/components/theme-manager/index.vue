<template>
  <el-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    :title="$t('themeManagerTitle')"
    width="min(860px, calc(100vw - 32px))"
    class="theme-manager-dialog"
    align-center
    append-to-body
    :close-on-click-modal="false"
    @open="loadThemes"
  >
    <div class="tm-wrap" v-loading="loading">
      <!-- Top policy & quick actions bar -->
      <div class="tm-toolbar">
        <div class="tm-toolbar-left">
          <el-button
            type="primary"
            :disabled="!state.allowUpload || uploading"
            :loading="uploading"
            @click="triggerFileInput"
          >
            <Icon icon="fluent:arrow-upload-20-regular" width="16" height="16" style="margin-right: 6px"/>
            {{ $t('themeUploadBtn') }}
          </el-button>
          <el-button plain @click="downloadStarterZip">
            <Icon icon="fluent:arrow-download-20-regular" width="16" height="16" style="margin-right: 6px"/>
            {{ $t('themeDownloadStarter') }}
          </el-button>
          <input
            ref="fileInputRef"
            type="file"
            accept=".dtp"
            class="tm-hidden-input"
            @change="onFileSelected"
          />
        </div>
        <div class="tm-toolbar-right">
          <span class="tm-policy-label">{{ $t('themeAllowUserSwitch') }}</span>
          <el-switch
            v-model="state.allowUserSwitch"
            :loading="policySaving"
            @change="onPolicyChange"
          />
        </div>
      </div>

      <!-- Storage / upload constraints hint -->
      <div class="tm-meta-strip">
        <div class="tm-meta-item">
          <el-tag size="small" :type="state.storageType === 'KV' ? 'warning' : 'success'" effect="plain">
            {{ $t('themeStorageBadge', { type: state.storageType || 'KV' }) }}
          </el-tag>
          <span class="tm-meta-text">
            {{ $t('themeLimitHint', { maxMb: maxTotalMb, maxFiles: state.limits.maxFiles || 80 }) }}
          </span>
        </div>
        <div class="tm-meta-item">
          <span class="tm-safe-link" @click="copySafeUrl" :title="$t('copy')">
            <Icon icon="fluent:shield-keyhole-20-regular" width="14" height="14"/>
            <span>{{ $t('themeSafeModeEntry') }}: <code>/_safe-theme</code></span>
          </span>
        </div>
      </div>

      <!-- Disabled upload alert -->
      <el-alert
        v-if="!state.allowUpload"
        type="warning"
        :closable="false"
        show-icon
        :title="$t('themeUploadDisabledTip')"
        class="tm-alert"
      />

      <!-- Runtime error diagnostic alert -->
      <el-alert
        v-if="themeRuntime.lastError"
        type="error"
        :closable="false"
        show-icon
        :title="themeRuntime.lastError"
        class="tm-alert"
      >
        <template #default>
          <div class="tm-error-actions">
            <el-button size="small" type="warning" plain @click="handleEnterSafeMode">
              {{ $t('themeEnterSafeMode') }}
            </el-button>
          </div>
        </template>
      </el-alert>

      <!-- Drag & drop upload progress / dropzone -->
      <div
        v-if="uploading"
        class="tm-upload-progress-box"
      >
        <div class="tm-progress-head">
          <span>{{ uploadStatusText }}</span>
          <span>{{ uploadPercent }}%</span>
        </div>
        <el-progress :percentage="uploadPercent" :stroke-width="6" :show-text="false"/>
      </div>
      <div
        v-else-if="state.allowUpload"
        class="tm-dropzone"
        :class="{ 'is-dragging': isDragging }"
        @click="triggerFileInput"
        @dragenter.prevent="isDragging = true"
        @dragover.prevent="isDragging = true"
        @dragleave.prevent="isDragging = false"
        @drop.prevent="onDropZip"
      >
        <Icon icon="fluent:folder-zip-24-regular" width="22" height="22" class="tm-drop-icon"/>
        <span>{{ $t('themeDropzoneHint') }}</span>
      </div>

      <!-- Theme cards grid -->
      <div class="tm-grid">
        <!-- Built-in default theme card -->
        <div
          class="tm-card"
          :class="{
            'is-active': !state.activeThemeId,
            'is-previewing': themeRuntime.previewThemeId === BUILTIN_THEME_ID
          }"
        >
          <div class="tm-preview tm-preview-builtin">
            <div class="tm-mini-side"><i></i><i></i><i></i></div>
            <div class="tm-mini-main"><i></i><i></i><i></i></div>
            <div class="tm-badges">
              <span v-if="!state.activeThemeId" class="tm-badge is-primary">{{ $t('themeSiteDefault') }}</span>
              <span v-if="themeRuntime.previewThemeId === BUILTIN_THEME_ID" class="tm-badge is-info">{{ $t('themePreviewingTag') }}</span>
            </div>
          </div>
          <div class="tm-card-body">
            <div class="tm-card-head">
              <div class="tm-name">{{ $t('themeBuiltinName') }}</div>
              <span class="tm-ver">built-in</span>
            </div>
            <div class="tm-desc">{{ $t('themeBuiltinDesc') }}</div>
            <div class="tm-tags">
              <el-tag size="small" effect="plain" type="info">Default</el-tag>
            </div>
            <div class="tm-actions">
              <el-button
                v-if="state.activeThemeId"
                size="small"
                type="primary"
                :loading="operatingId === '__activate__builtin'"
                @click="handleActivate('')"
              >
                {{ $t('themeSetDefault') }}
              </el-button>
              <el-button
                v-else
                size="small"
                disabled
              >
                {{ $t('themeInUse') }}
              </el-button>
              <el-button
                v-if="themeRuntime.previewThemeId === BUILTIN_THEME_ID"
                size="small"
                plain
                @click="handlePreview('')"
              >
                {{ $t('themeExitPreview') }}
              </el-button>
              <el-button
                v-else-if="state.activeThemeId"
                size="small"
                plain
                @click="handlePreview(BUILTIN_THEME_ID)"
              >
                {{ $t('themePreviewBtn') }}
              </el-button>
            </div>
          </div>
        </div>

        <!-- Uploaded custom themes -->
        <div
          v-for="item in state.themes"
          :key="item.id"
          class="tm-card"
          :class="{
            'is-active': state.activeThemeId === item.id,
            'is-previewing': themeRuntime.previewThemeId === item.id
          }"
        >
          <div class="tm-preview">
            <img
              v-if="item.preview && !previewErrors[item.id]"
              :src="getAssetUrl(item, item.preview)"
              :alt="item.name"
              class="tm-preview-img"
              @error="previewErrors[item.id] = true"
            />
            <div v-else class="tm-preview-fallback" :style="getFallbackStyle(item)">
              <div class="tm-mini-side" :style="{ background: getThemeAsideColor(item) }"><i></i><i></i><i></i></div>
              <div class="tm-mini-main">
                <i :style="{ background: getThemePrimaryColor(item) }"></i>
                <i></i>
                <i></i>
              </div>
            </div>
            <div class="tm-badges">
              <span v-if="state.activeThemeId === item.id" class="tm-badge is-primary">{{ $t('themeSiteDefault') }}</span>
              <span v-if="themeRuntime.previewThemeId === item.id" class="tm-badge is-info">{{ $t('themePreviewingTag') }}</span>
            </div>
          </div>

          <div class="tm-card-body">
            <div class="tm-card-head">
              <div class="tm-name" :title="item.name">{{ item.name }}</div>
              <span class="tm-ver">v{{ item.version }}</span>
            </div>
            <div class="tm-meta-sub">
              <span>ID: {{ item.id }}</span>
              <span v-if="item.author">· {{ item.author }}</span>
              <span v-if="item.totalSize">· {{ formatSize(item.totalSize) }}</span>
            </div>
            <div class="tm-desc" :title="item.description">{{ item.description || $t('themeNoDesc') }}</div>
            <div class="tm-tags">
              <el-tag v-if="item.entry" size="small" effect="plain" type="primary">ESM</el-tag>
              <el-tag v-if="item.styles?.length" size="small" effect="plain" type="success">CSS ×{{ item.styles.length }}</el-tag>
              <el-tag
                v-for="slot in (item.slots || []).slice(0, 3)"
                :key="'s-' + slot"
                size="small"
                effect="plain"
                type="warning"
              >
                {{ slot }}
              </el-tag>
              <el-tag
                v-for="widget in (item.widgets || []).slice(0, 2)"
                :key="'w-' + widget"
                size="small"
                effect="plain"
                type="info"
              >
                {{ widget }}
              </el-tag>
            </div>
            <div class="tm-actions">
              <el-button
                v-if="state.activeThemeId !== item.id"
                size="small"
                type="primary"
                :loading="operatingId === '__activate__' + item.id"
                @click="handleActivate(item.id)"
              >
                {{ $t('themeSetDefault') }}
              </el-button>
              <el-button v-else size="small" disabled>
                {{ $t('themeInUse') }}
              </el-button>

              <el-button
                v-if="themeRuntime.previewThemeId === item.id"
                size="small"
                plain
                @click="handlePreview('')"
              >
                {{ $t('themeExitPreview') }}
              </el-button>
              <el-button
                v-else
                size="small"
                plain
                @click="handlePreview(item.id)"
              >
                {{ $t('themePreviewBtn') }}
              </el-button>

              <el-button
                size="small"
                text
                type="danger"
                :loading="operatingId === '__delete__' + item.id"
                @click="handleDelete(item)"
              >
                {{ $t('delete') }}
              </el-button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Icon } from '@iconify/vue';
import {
  themeList,
  themeUploadInit,
  themeUploadFile,
  themeUploadCommit,
  themeUploadAbort,
  themeActivate,
  themeSetPolicy,
  themeDelete
} from '@/request/theme.js';
import { useSettingStore } from '@/store/setting.js';
import { parseZipArchive } from '@/theme/zip-utils.js';
import { buildThemeAssetUrl } from '@/theme/sdk.js';
import {
  themeRuntime,
  applyActiveTheme,
  previewTheme,
  clearPreviewTheme,
  enterSafeMode,
  BUILTIN_THEME_ID
} from '@/theme/runtime.js';
import { generateStarterThemeZip } from '@/theme/starter-theme.js';

defineProps({
  modelValue: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['update:modelValue', 'updated']);
const { t } = useI18n();
const settingStore = useSettingStore();

const fileInputRef = ref(null);
const loading = ref(false);
const uploading = ref(false);
const uploadPercent = ref(0);
const uploadStatusText = ref('');
const policySaving = ref(false);
const operatingId = ref('');
const isDragging = ref(false);
const previewErrors = reactive({});

const state = reactive({
  activeThemeId: '',
  allowUserSwitch: true,
  allowUpload: true,
  storageType: 'KV',
  themes: [],
  limits: {
    maxThemes: 20,
    maxFiles: 80,
    maxFileSize: 2 * 1024 * 1024,
    maxTotalSize: 5 * 1024 * 1024
  }
});

const maxTotalMb = computed(() => Math.round((state.limits.maxTotalSize || 5 * 1024 * 1024) / (1024 * 1024)));

function syncStoreThemeConfig(cfg) {
  if (!cfg) return;
  state.activeThemeId = cfg.activeThemeId || '';
  state.allowUserSwitch = cfg.allowUserSwitch !== false;
  state.themes = Array.isArray(cfg.themes) ? cfg.themes : [];

  settingStore.settings.themeConfig = {
    ...(settingStore.settings.themeConfig || {}),
    activeThemeId: state.activeThemeId,
    allowUserSwitch: state.allowUserSwitch,
    allowUpload: state.allowUpload,
    themes: state.themes
  };
  emit('updated', settingStore.settings.themeConfig);
}

async function loadThemes() {
  loading.value = true;
  try {
    const data = await themeList();
    state.storageType = data.storageType || 'KV';
    state.allowUpload = data.allowUpload !== false;
    if (data.limits) {
      state.limits = data.limits;
    }
    syncStoreThemeConfig(data);
  } catch (err) {
    ElMessage.error(err?.message || t('themeLoadFail'));
  } finally {
    loading.value = false;
  }
}

function triggerFileInput() {
  if (!state.allowUpload || uploading.value) return;
  fileInputRef.value?.click();
}

function onFileSelected(event) {
  const file = event.target?.files?.[0];
  if (event.target) event.target.value = '';
  if (file) {
    void processZipFile(file);
  }
}

function onDropZip(event) {
  isDragging.value = false;
  if (!state.allowUpload || uploading.value) return;
  const file = event.dataTransfer?.files?.[0];
  if (file) {
    void processZipFile(file);
  }
}

async function processZipFile(file) {
  if (!file.name.toLowerCase().endsWith('.dtp')) {
    ElMessage.warning(t('themeZipOnly'));
    return;
  }

  uploading.value = true;
  uploadPercent.value = 5;
  uploadStatusText.value = t('themeUploadParsing');
  let sessionId = '';

  try {
    const arrayBuffer = await file.arrayBuffer();
    const entries = await parseZipArchive(arrayBuffer);

    const manifestEntry = entries.find(e => e.path === 'theme.json');
    if (!manifestEntry) {
      throw new Error(t('themeMissingManifest'));
    }

    let manifest;
    try {
      const jsonText = new TextDecoder('utf-8').decode(manifestEntry.bytes);
      manifest = JSON.parse(jsonText);
    } catch {
      throw new Error(t('themeInvalidManifestJson'));
    }

    uploadPercent.value = 15;
    uploadStatusText.value = t('themeUploadInit');

    const filesMeta = entries.map(e => ({ path: e.path, size: e.size }));
    const initResp = await themeUploadInit(manifest, filesMeta);
    sessionId = initResp.sessionId;

    const uploadedPaths = [];
    const total = entries.length;
    const concurrency = 3;
    let completed = 0;

    // Upload files with bounded concurrency to be friendly to Workers & KV/R2
    for (let i = 0; i < entries.length; i += concurrency) {
      const batch = entries.slice(i, i + concurrency);
      await Promise.all(batch.map(async (entry) => {
        const blob = new Blob([entry.bytes]);
        await themeUploadFile(sessionId, entry.path, blob);
        uploadedPaths.push(entry.path);
        completed++;
        uploadPercent.value = 15 + Math.round((completed / total) * 75);
        uploadStatusText.value = t('themeUploadProgress', { done: completed, total });
      }));
    }

    uploadPercent.value = 94;
    uploadStatusText.value = t('themeUploadCommitting');

    const commitResp = await themeUploadCommit(sessionId, uploadedPaths);
    sessionId = '';
    uploadPercent.value = 100;

    if (commitResp?.theme?.id) {
      delete previewErrors[commitResp.theme.id];
    }
    syncStoreThemeConfig(commitResp.themeConfig);
    await applyActiveTheme({ force: true });

    ElMessage.success(t('themeUploadSuccess', { name: commitResp?.theme?.name || manifest.name }));
  } catch (err) {
    if (sessionId) {
      void themeUploadAbort(sessionId);
    }
    ElMessage.error(err?.message || t('themeUploadFail'));
  } finally {
    uploading.value = false;
    uploadPercent.value = 0;
    uploadStatusText.value = '';
  }
}

async function handleActivate(themeId) {
  operatingId.value = '__activate__' + (themeId || 'builtin');
  try {
    const saved = await themeActivate(themeId);
    if (themeRuntime.previewThemeId) {
      await clearPreviewTheme();
    }
    syncStoreThemeConfig(saved);
    await applyActiveTheme({ force: true });
    ElMessage.success(t('themeActivateSuccess'));
  } catch (err) {
    ElMessage.error(err?.message || t('themeOperationFail'));
  } finally {
    operatingId.value = '';
  }
}

async function handlePreview(themeId) {
  try {
    await previewTheme(themeId);
    if (themeId) {
      ElMessage.info(t('themePreviewStarted'));
    } else {
      ElMessage.info(t('themePreviewExited'));
    }
  } catch (err) {
    ElMessage.error(err?.message || t('themeOperationFail'));
  }
}

async function handleDelete(item) {
  try {
    await ElMessageBox.confirm(
      t('themeDeleteConfirm', { name: item.name }),
      t('delete'),
      { type: 'warning', confirmButtonText: t('confirm'), cancelButtonText: t('cancel') }
    );
  } catch {
    return;
  }

  operatingId.value = '__delete__' + item.id;
  try {
    const saved = await themeDelete(item.id);
    if (themeRuntime.previewThemeId === item.id) {
      await clearPreviewTheme();
    }
    syncStoreThemeConfig(saved);
    await applyActiveTheme({ force: true });
    ElMessage.success(t('themeDeleteSuccess'));
  } catch (err) {
    ElMessage.error(err?.message || t('themeOperationFail'));
  } finally {
    operatingId.value = '';
  }
}

async function onPolicyChange(val) {
  policySaving.value = true;
  try {
    const saved = await themeSetPolicy(Boolean(val));
    syncStoreThemeConfig(saved);
    await applyActiveTheme({ force: true });
    ElMessage.success(t('saveSuccessMsg'));
  } catch (err) {
    state.allowUserSwitch = !val;
    ElMessage.error(err?.message || t('themeOperationFail'));
  } finally {
    policySaving.value = false;
  }
}

function downloadStarterZip() {
  const blob = generateStarterThemeZip();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'nordic-emerald-v1.0.0.dtp';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copySafeUrl() {
  const safeUrl = `${window.location.origin}/_safe-theme`;
  try {
    await navigator.clipboard.writeText(safeUrl);
    ElMessage.success(t('copySuccessMsg'));
  } catch {
    ElMessage.info(safeUrl);
  }
}

function handleEnterSafeMode() {
  void enterSafeMode();
}

function getAssetUrl(item, rel) {
  return buildThemeAssetUrl(item, rel);
}

function getThemePrimaryColor(item) {
  return item?.variables?.light?.['--el-color-primary'] || item?.variables?.dark?.['--el-color-primary'] || '#2563EB';
}

function getThemeAsideColor(item) {
  return item?.variables?.light?.['--aside-backgound'] || '#0F172A';
}

function getFallbackStyle(item) {
  return {
    background: item?.variables?.light?.['--settings-page-background'] || '#F8FAFC'
  };
}

function formatSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
</script>

<style scoped lang="scss">
.tm-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tm-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.tm-toolbar-left,
.tm-toolbar-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  max-width: 100%;

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }
}

.tm-hidden-input {
  display: none;
}

.tm-policy-label {
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.tm-meta-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--el-fill-color-lighter);
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.tm-meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tm-safe-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  color: var(--el-text-color-secondary);
  transition: color 0.15s ease;

  &:hover {
    color: var(--el-color-primary);
  }

  code {
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--el-fill-color);
    font-size: 12px;
  }
}

.tm-alert {
  border-radius: 10px;
}

.tm-error-actions {
  margin-top: 6px;
}

.tm-dropzone {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 16px;
  border: 1.5px dashed var(--el-border-color);
  border-radius: 10px;
  background: var(--el-fill-color-extra-light);
  color: var(--el-text-color-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease, color 0.2s ease;

  &:hover,
  &.is-dragging {
    border-color: var(--el-color-primary);
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}

.tm-upload-progress-box {
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--el-border-color-light);
  background: var(--el-fill-color-extra-light);
}

.tm-progress-head {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  margin-bottom: 8px;
  color: var(--el-text-color-primary);
}

.tm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 14px;
  max-height: 460px;
  overflow-y: auto;
  padding: 2px;
}

.tm-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--el-border-color);
  border-radius: 12px;
  overflow: hidden;
  background: var(--el-bg-color);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &.is-active {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 1px var(--el-color-primary);
  }

  &.is-previewing {
    border-color: #38BDF8;
  }
}

.tm-preview {
  position: relative;
  height: 120px;
  background: var(--el-fill-color-lighter);
  overflow: hidden;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.tm-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.tm-preview-builtin,
.tm-preview-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  background: #F4F7FB;
}

.tm-mini-side {
  width: 28%;
  padding: 14px 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #0F172A;

  i {
    display: block;
    height: 6px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.26);
  }

  i:first-child {
    background: #38BDF8;
  }
}

.tm-mini-main {
  flex: 1;
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;

  i {
    display: block;
    height: 8px;
    border-radius: 4px;
    background: #CBD5E1;
  }

  i:first-child {
    width: 60%;
    background: #2563EB;
  }
}

.tm-badges {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 6px;
}

.tm-badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: #FFFFFF;

  &.is-primary {
    background: var(--el-color-primary);
  }

  &.is-info {
    background: #0284C7;
  }
}

.tm-card-body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}

.tm-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.tm-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tm-ver {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  flex-shrink: 0;
}

.tm-meta-sub {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tm-desc {
  font-size: 12px;
  color: var(--el-text-color-regular);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 34px;
}

.tm-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  min-height: 24px;
}

.tm-actions {
  margin-top: auto;
  padding-top: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }
}
</style>
