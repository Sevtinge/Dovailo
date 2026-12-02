const DARK_BASE_BG = { r: 20, g: 20, b: 20, a: 1 }

function resolveHostDarkBaseBg() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return DARK_BASE_BG
  const probe = document.createElement('div')
  probe.style.display = 'none'
  probe.style.backgroundColor = 'var(--wise-canvas, var(--el-bg-color, #141414))'
  document.body.appendChild(probe)
  const computed = window.getComputedStyle(probe).backgroundColor
  probe.remove()
  const parsed = parseRgba(computed)
  if (parsed && parsed.a > 0.5 && relativeLuminance(parsed) < 0.2) {
    return { r: parsed.r, g: parsed.g, b: parsed.b, a: 1 }
  }
  return DARK_BASE_BG
}

const SKIP_TAGS = new Set(['STYLE', 'SCRIPT', 'NOSCRIPT', 'LINK', 'META', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS', 'PICTURE', 'SOURCE', 'SVG'])

export function parseRgba(value) {
  if (!value || typeof value !== 'string') return null
  const trimmed = value.trim().toLowerCase()
  if (trimmed === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }

  const match = trimmed.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/)
  if (!match) return null

  let a = 1
  if (match[4] !== undefined) {
    a = match[4].endsWith('%') ? parseFloat(match[4]) / 100 : parseFloat(match[4])
  }

  return {
    r: Math.max(0, Math.min(255, Math.round(parseFloat(match[1])))),
    g: Math.max(0, Math.min(255, Math.round(parseFloat(match[2])))),
    b: Math.max(0, Math.min(255, Math.round(parseFloat(match[3])))),
    a: Math.max(0, Math.min(1, Number.isNaN(a) ? 1 : a))
  }
}

export function compositeOver(fg, bg) {
  const alpha = fg.a
  if (alpha >= 0.999) return { r: fg.r, g: fg.g, b: fg.b, a: 1 }
  if (alpha <= 0.001) return { r: bg.r, g: bg.g, b: bg.b, a: 1 }
  return {
    r: Math.round(fg.r * alpha + bg.r * (1 - alpha)),
    g: Math.round(fg.g * alpha + bg.g * (1 - alpha)),
    b: Math.round(fg.b * alpha + bg.b * (1 - alpha)),
    a: 1
  }
}

function linearizeChannel(channel) {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance({ r, g, b }) {
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b)
}

export function contrastRatio(c1, c2) {
  const l1 = relativeLuminance(c1)
  const l2 = relativeLuminance(c2)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export function rgbToHsl(r, g, b) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  const d = max - min

  if (d === 0) return { h: 0, s: 0, l }

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0)
  } else if (max === gn) {
    h = (bn - rn) / d + 2
  } else {
    h = (rn - gn) / d + 4
  }
  return { h: h * 60, s, l }
}

export function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1))
  const m = l - c / 2

  let rn = 0
  let gn = 0
  let bn = 0
  if (hn < 60) {
    rn = c; gn = x
  } else if (hn < 120) {
    rn = x; gn = c
  } else if (hn < 180) {
    gn = c; bn = x
  } else if (hn < 240) {
    gn = x; bn = c
  } else if (hn < 300) {
    rn = x; bn = c
  } else {
    rn = c; bn = x
  }

  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255)
  }
}

function toCssColor({ r, g, b, a = 1 }) {
  if (a >= 0.999) return `rgb(${r}, ${g}, ${b})`
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`
}

function isLightColor(rgba) {
  const lum = relativeLuminance(rgba)
  if (lum > 0.65) return true
  const { l } = rgbToHsl(rgba.r, rgba.g, rgba.b)
  return l > 0.82
}

export function adaptBackgroundColor(rgba, baseBg = DARK_BASE_BG) {
  const { h, s, l } = rgbToHsl(rgba.r, rgba.g, rgba.b)

  if (s <= 0.15) {
    // 纯白背景直接对齐当前主题真实深色画布（如 Wise #111112 或默认 #141414）
    if (l >= 0.96) {
      return { r: baseBg.r, g: baseBg.g, b: baseBg.b, a: rgba.a }
    }
    const baseHsl = rgbToHsl(baseBg.r, baseBg.g, baseBg.b)
    const nextL = Math.max(baseHsl.l, Math.min(0.22, baseHsl.l + (1 - l) * 0.45))
    const rgb = hslToRgb(baseHsl.h, Math.min(baseHsl.s, 0.05), nextL)
    return { ...rgb, a: rgba.a }
  }

  // 浅色彩色底（如浅蓝提示框、浅黄警告框）保留色相并压暗明度
  const nextS = Math.min(s, 0.45)
  const nextL = Math.max(0.13, Math.min(0.22, 0.14 + (1 - l) * 0.25))
  const rgb = hslToRgb(h, nextS, nextL)
  return { ...rgb, a: rgba.a }
}

export function adaptTextColor(fgRgba, bgRgba) {
  const effectiveFg = compositeOver(fgRgba, bgRgba)
  const bgLum = relativeLuminance(bgRgba)
  if (bgLum >= 0.4) return null

  const currentContrast = contrastRatio(effectiveFg, bgRgba)
  const fgLum = relativeLuminance(effectiveFg)
  if (currentContrast >= 4.5 && fgLum >= 0.25) return null

  const { h, s, l } = rgbToHsl(fgRgba.r, fgRgba.g, fgRgba.b)

  if (s <= 0.18) {
    // 黑/深灰文字映射到舒适的亮灰阶，保留主副文字层次
    let nextL = Math.max(0.62, Math.min(0.93, 0.93 - l * 0.55))
    let rgb = hslToRgb(h, Math.min(s, 0.06), nextL)
    while (contrastRatio(rgb, bgRgba) < 4.8 && nextL < 0.95) {
      nextL = Math.min(0.95, nextL + 0.04)
      rgb = hslToRgb(h, Math.min(s, 0.06), nextL)
    }
    return { ...rgb, a: fgRgba.a }
  }

  // 彩色文字（如深蓝链接、深红/深绿提示）保留色相并提升明度以确保对比度
  const nextS = Math.min(s, 0.85)
  let nextL = Math.max(0.66, Math.min(0.84, 1 - l * 0.45))
  let rgb = hslToRgb(h, nextS, nextL)
  while (contrastRatio(rgb, bgRgba) < 4.8 && nextL < 0.92) {
    nextL = Math.min(0.92, nextL + 0.04)
    rgb = hslToRgb(h, nextS, nextL)
  }
  return { ...rgb, a: fgRgba.a }
}

export function adaptBorderColor(rgba) {
  const { h, s, l } = rgbToHsl(rgba.r, rgba.g, rgba.b)
  if (s <= 0.15) {
    const nextL = Math.max(0.18, Math.min(0.32, 0.18 + (1 - l) * 0.4))
    const rgb = hslToRgb(h, Math.min(s, 0.05), nextL)
    return { ...rgb, a: rgba.a }
  }
  const nextS = Math.min(s, 0.45)
  const nextL = Math.max(0.24, Math.min(0.36, 0.25 + (1 - l) * 0.25))
  const rgb = hslToRgb(h, nextS, nextL)
  return { ...rgb, a: rgba.a }
}

function getLightGradientFallback(bgImage) {
  if (!bgImage || bgImage === 'none' || bgImage.includes('url(')) return null
  if (!bgImage.includes('gradient(')) return null

  const colorMatches = bgImage.match(/rgba?\([^)]+\)/g)
  if (!colorMatches || !colorMatches.length) return null

  const colors = colorMatches.map(parseRgba).filter(Boolean)
  if (!colors.length) return null

  const allLight = colors.every((c) => c.a <= 0.05 || isLightColor(c))
  if (!allLight) return null

  const firstOpaque = colors.find((c) => c.a > 0.05) || colors[0]
  return adaptBackgroundColor(firstOpaque)
}

const BORDER_SIDES = [
  { width: 'borderTopWidth', style: 'borderTopStyle', color: 'borderTopColor', prop: 'border-top-color' },
  { width: 'borderRightWidth', style: 'borderRightStyle', color: 'borderRightColor', prop: 'border-right-color' },
  { width: 'borderBottomWidth', style: 'borderBottomStyle', color: 'borderBottomColor', prop: 'border-bottom-color' },
  { width: 'borderLeftWidth', style: 'borderLeftStyle', color: 'borderLeftColor', prop: 'border-left-color' }
]

export function applyDarkModeToShadowContent(rootEl) {
  if (!rootEl || typeof window === 'undefined') return

  // 第一阶段：只读采集计算样式，避免读写交错触发反复回流
  const records = []
  const parentIndexMap = new Map()

  const walk = (el, parentIdx) => {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return
    if (SKIP_TAGS.has(el.tagName)) return
    if (typeof SVGElement !== 'undefined' && el instanceof SVGElement) return

    const cs = window.getComputedStyle(el)
    const idx = records.length
    const borders = []
    for (const side of BORDER_SIDES) {
      if (cs[side.style] !== 'none' && parseFloat(cs[side.width]) > 0) {
        const parsed = parseRgba(cs[side.color])
        if (parsed && parsed.a > 0.05) {
          borders.push({ prop: side.prop, rgba: parsed })
        }
      }
    }

    records.push({
      el,
      parentIdx,
      bg: parseRgba(cs.backgroundColor),
      fg: parseRgba(cs.color),
      bgImage: cs.backgroundImage || 'none',
      borders
    })
    parentIndexMap.set(el, idx)

    for (const child of el.children) {
      walk(child, idx)
    }
  }

  walk(rootEl, -1)

  // 第二阶段：自顶向下推算实际有效背景并应用深色适配样式
  const hostDarkBase = resolveHostDarkBaseBg()
  const resolvedBg = new Array(records.length)

  for (let i = 0; i < records.length; i++) {
    const rec = records[i]
    const parentBg = rec.parentIdx >= 0 ? resolvedBg[rec.parentIdx] : hostDarkBase
    const hasBgUrl = rec.bgImage && rec.bgImage.includes('url(')

    let currentBg = parentBg

    const gradientFallback = getLightGradientFallback(rec.bgImage)
    if (gradientFallback) {
      rec.el.style.setProperty('background-image', 'none', 'important')
      rec.el.style.setProperty('background-color', toCssColor(gradientFallback), 'important')
      currentBg = compositeOver(gradientFallback, parentBg)
    } else if (rec.bg && rec.bg.a > 0.05) {
      if (!hasBgUrl && isLightColor(rec.bg)) {
        const adaptedBg = adaptBackgroundColor(rec.bg, hostDarkBase)
        rec.el.style.setProperty('background-color', toCssColor(adaptedBg), 'important')
        currentBg = compositeOver(adaptedBg, parentBg)
      } else {
        currentBg = compositeOver(rec.bg, parentBg)
      }
    }

    resolvedBg[i] = currentBg

    // 若元素本身带背景图（如 banner），不强行改写文字颜色，避免破坏图片上的文字
    if (!hasBgUrl && rec.fg && rec.fg.a > 0.05) {
      const adaptedFg = adaptTextColor(rec.fg, currentBg)
      if (adaptedFg) {
        rec.el.style.setProperty('color', toCssColor(adaptedFg), 'important')
      }
    }

    // 亮色边框在深色背景下显得刺眼，适配为柔和深色边框
    if (relativeLuminance(currentBg) < 0.4 && rec.borders.length) {
      for (const b of rec.borders) {
        if (isLightColor(b.rgba)) {
          const adaptedBorder = adaptBorderColor(b.rgba)
          rec.el.style.setProperty(b.prop, toCssColor(adaptedBorder), 'important')
        }
      }
    }
  }
}
