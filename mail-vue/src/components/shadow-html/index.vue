<template>
  <div class="content-box" ref="contentBox">
    <div ref="container" class="content-html"></div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { sanitizeEmailHtml } from '@/utils/email-html.js'
import { applyDarkModeToShadowContent } from '@/utils/email-dark-mode.js'
import { themeRuntime } from '@/theme/runtime.js'
import { useUiStore } from '@/store/ui.js'

const BLOCKED_TAGS = new Set(['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'BASE', 'FRAME'])

const BASE_HOST_CSS = `
  :host {
    all: initial;
    width: 100%;
    height: 100%;
    font-family: Inter, 'Helvetica Neue', Helvetica, 'PingFang SC',
                'Hiragino Sans GB', 'Microsoft YaHei', '微软雅黑', Arial, sans-serif;
    font-size: 14px;
    line-height: 1.5;
    word-break: break-word;
  }

  h1, h2, h3, h4 {
    font-size: 18px;
    font-weight: 700;
  }

  p {
    margin: 0;
  }

  a {
    text-decoration: none;
  }

  .shadow-content {
    width: fit-content;
    height: fit-content;
    min-width: 100%;
  }

  img:not(table img) {
    max-width: 100%;
    height: auto !important;
  }
`

const LIGHT_THEME_CSS = `
  :host {
    color-scheme: light;
    color: var(--wise-ink, var(--el-text-color-primary, #13181D));
  }

  a {
    color: var(--el-color-primary, #0E70DF);
  }

  .shadow-content {
    background: var(--wise-canvas, var(--el-bg-color, #FFFFFF));
  }
`

const DARK_THEME_CSS = `
  :host {
    color-scheme: dark;
    color: var(--wise-ink, var(--el-text-color-primary, #EDEDEE));
  }

  a {
    color: var(--accent-active-text, #60A5FA);
  }

  hr {
    border-color: var(--wise-border-ring, #3A3A3D);
  }

  blockquote {
    border-left-color: var(--wise-border-ring, #3A3A3D);
    color: var(--wise-body, #B8BCC4);
  }

  .shadow-content {
    background: var(--wise-canvas, var(--el-bg-color, #141414));
    color: var(--wise-ink, var(--el-text-color-primary, #EDEDEE));
  }
`

const FORCE_WHITE_CSS = `
  :host {
    color-scheme: light;
    color: #13181D;
  }

  a {
    color: #0E70DF;
  }

  .shadow-content {
    background: #FFFFFF !important;
    background-color: #FFFFFF !important;
    color: #13181D;
  }
`

const props = defineProps({
  html: {
    type: String,
    required: true
  },
  dark: {
    type: Boolean,
    default: false
  },
  forceWhite: {
    type: Boolean,
    default: false
  }
})

const uiStore = useUiStore()
const container = ref(null)
const contentBox = ref(null)
let shadowRoot = null

function updateContent() {
  if (!shadowRoot) return

  const style = document.createElement('style')
  const themeCss = props.forceWhite
    ? FORCE_WHITE_CSS
    : (props.dark ? DARK_THEME_CSS : LIGHT_THEME_CSS)
  style.textContent = BASE_HOST_CSS + themeCss

  const content = document.createElement('div')
  content.className = 'shadow-content'

  const doc = new DOMParser().parseFromString(sanitizeEmailHtml(props.html) || '', 'text/html')
  // 只取 CSSOM 解析后的声明。属性值里的标签不会再被当成 HTML。
  if (doc.body?.style?.cssText) {
    content.style.cssText = doc.body.style.cssText
  }
  const bodyBg = doc.body?.getAttribute('bgcolor')
  if (bodyBg && !content.style.backgroundColor) {
    content.style.backgroundColor = bodyBg
  }
  const bodyText = doc.body?.getAttribute('text')
  if (bodyText && !content.style.color) {
    content.style.color = bodyText
  }
  if (props.forceWhite) {
    content.style.setProperty('background-color', '#FFFFFF', 'important')
    if (content.style.backgroundImage && !content.style.backgroundImage.includes('url(')) {
      content.style.setProperty('background-image', 'none', 'important')
    }
  }

  for (const node of doc.head.querySelectorAll('style')) {
    content.appendChild(document.importNode(node, true))
  }
  for (const node of [...doc.body.childNodes]) {
    if (node.nodeType === Node.ELEMENT_NODE && BLOCKED_TAGS.has(node.tagName)) continue
    content.appendChild(document.importNode(node, true))
  }
  content.querySelectorAll('script,iframe,object,embed,link,meta,base,frame').forEach((node) => node.remove())

  shadowRoot.replaceChildren(style, content)

  if (props.dark && !props.forceWhite) {
    applyDarkModeToShadowContent(content)
  }
}

function autoScale() {
  if (!shadowRoot || !contentBox.value) return

  const hostElement = shadowRoot.host
  hostElement.style.zoom = ''

  const parent = contentBox.value
  const shadowContent = shadowRoot.querySelector('.shadow-content')

  if (!shadowContent) return

  const parentWidth = parent.offsetWidth
  const childWidth = shadowContent.scrollWidth

  if (childWidth === 0) return

  const scale = parentWidth / childWidth

  hostElement.style.zoom = scale
}

onMounted(() => {
  shadowRoot = container.value.attachShadow({ mode: 'open' })
  updateContent()
  autoScale()
})

watch(() => [props.html, props.dark, props.forceWhite, uiStore.accentColor, themeRuntime.revisionKey], () => {
  updateContent()
  autoScale()
})
</script>

<style scoped>
.content-box {
  width: 100%;
  height: 100%;
  overflow: hidden;
  font-family: Inter, "Helvetica Neue", Helvetica, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "微软雅黑", Arial, sans-serif;
}

.content-html {
  width: 100%;
  height: 100%;
}
</style>
