<template>
  <div class="theme-options" role="radiogroup" :aria-label="t('themeStyle')">
    <label
      v-for="option in themeOptions"
      :key="option.mode"
      class="theme-card"
      :class="{ 'is-selected': currentMode === option.mode }"
    >
      <span v-if="option.mode === 'auto'" class="theme-preview preview-auto" aria-hidden="true">
        <span class="preview-half half-light">
          <span class="preview-sidebar"><i/><i/><i/></span>
          <span class="preview-main"><i/><i/><i/></span>
        </span>
        <span class="preview-half half-dark">
          <span class="preview-sidebar"><i/><i/><i/></span>
          <span class="preview-main"><i/><i/><i/></span>
        </span>
      </span>
      <span v-else class="theme-preview" :class="{ 'preview-dark': option.mode === 'dark' }" aria-hidden="true">
        <span class="preview-sidebar"><i/><i/><i/></span>
        <span class="preview-main"><i/><i/><i/></span>
      </span>
      <span class="theme-caption">
        <span>{{ t(option.label) }}</span>
        <input
          type="radio"
          :name="groupName"
          :value="option.mode"
          :checked="currentMode === option.mode"
          @change="selectTheme(option.mode, $event)"
        >
      </span>
    </label>
  </div>
</template>

<script setup>
import {computed, useId} from 'vue'
import {useI18n} from 'vue-i18n'
import {useUiStore} from '@/store/ui.js'

const {t} = useI18n()
const uiStore = useUiStore()
const groupName = useId()
const themeOptions = [
  {label: 'lightTheme', mode: 'light'},
  {label: 'darkTheme', mode: 'dark'},
  {label: 'autoTheme', mode: 'auto'},
]

const currentMode = computed(() => {
  if (['light', 'dark', 'auto'].includes(uiStore.themeMode)) {
    return uiStore.themeMode
  }
  return uiStore.dark ? 'dark' : 'light'
})

function selectTheme(mode, event) {
  uiStore.themeMode = mode
  const nextIsDark = mode === 'auto'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : mode === 'dark'

  const bounds = event.currentTarget.closest('.theme-card')?.getBoundingClientRect()
  changeDark(nextIsDark, {
    x: bounds ? bounds.left + bounds.width / 2 : window.innerWidth / 2,
    y: bounds ? bounds.top + bounds.height / 2 : window.innerHeight / 2,
  })
}

function changeDark(nextIsDark, origin) {
  if (nextIsDark === uiStore.dark) return

  const root = document.documentElement
  const applyTheme = () => {
    root.classList.toggle('dark', nextIsDark)
    document.getElementById('theme-color-meta')?.setAttribute(
      'content',
      nextIsDark ? '#141414' : '#FFFFFF'
    )
    uiStore.dark = nextIsDark
  }

  if (!document.startViewTransition) {
    applyTheme()
    return
  }

  const endRadius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y)
  )
  root.setAttribute('data-theme-to', nextIsDark ? 'dark' : 'light')
  root.style.setProperty('--vt-x', `${origin.x}px`)
  root.style.setProperty('--vt-y', `${origin.y}px`)
  root.style.setProperty('--vt-end-radius', `${endRadius + 10}px`)
  const transition = document.startViewTransition(applyTheme)
  transition.finished.finally(() => root.removeAttribute('data-theme-to'))
}
</script>

<style scoped lang="scss">
.theme-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 170px));
  gap: 16px;
  width: 100%;
  max-width: 542px;

  @media (max-width: 560px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
}

.theme-card {
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:hover,
  &.is-selected {
    border-color: var(--el-color-primary);
  }

  &.is-selected {
    box-shadow: 0 0 0 1px var(--el-color-primary);
  }

  &:has(input:focus-visible) {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 3px;
  }
}

.theme-preview {
  position: relative;
  display: flex;
  aspect-ratio: 1.6;
  overflow: hidden;
  border: 1px solid #dfe1e5;
  border-radius: 6px;
  background: #ffffff;

  i {
    display: block;
    height: 6px;
    border-radius: 2px;
    background: #e2e4e8;
  }

  .preview-sidebar {
    display: grid;
    align-content: start;
    gap: 8px;
    width: 28%;
    padding: 12px 6px;
    background: #f0f1f3;

    i:first-child {
      background: #91caff;
    }
  }

  .preview-main {
    display: grid;
    flex: 1;
    align-content: start;
    gap: 12px;
    padding: 12px;

    i:first-child {
      width: 55%;
    }
  }

  &.preview-dark {
    background: #141414;
    border-color: #363638;

    i {
      background: #2e2e30;
    }

    .preview-sidebar {
      background: #0f0f10;

      i:first-child {
        background: var(--el-color-primary);
      }
    }
  }

  &.preview-auto {
    border-color: #cbd5e1;

    .preview-half {
      position: absolute;
      inset: 0;
      display: flex;
    }

    .half-light {
      background: #ffffff;
      clip-path: polygon(0 0, 58% 0, 42% 100%, 0 100%);
    }

    .half-dark {
      background: #141414;
      clip-path: polygon(58% 0, 100% 0, 100% 100%, 42% 100%);

      i {
        background: #2e2e30;
      }

      .preview-sidebar {
        background: #0f0f10;

        i:first-child {
          background: var(--el-color-primary);
        }
      }
    }
  }
}

.theme-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 32px;
  padding-top: 4px;
  font-size: 14px;
  color: var(--el-text-color-primary);

  input {
    flex-shrink: 0;
    margin: 0;
    accent-color: var(--el-color-primary);
    cursor: pointer;
  }
}
</style>
