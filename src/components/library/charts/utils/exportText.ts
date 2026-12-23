/**
 * 匯出圖片：HTML 的文字 → SVG 的 <text>（圖表內部使用，沒有匯出）
 *
 * SVG 沒有換行、省略號、靠右對齊這些事，照畫面上量到的位置一段一段寫。
 * 文字的高低用基線（alphabetic baseline）表示：dominant-baseline 只有瀏覽器認得，貼進簡報後文字會往上跑半個字。
 */
import { el, num, paintAttrs, toPaint } from './exportPaint'

/** 字型的上緣、下緣、小寫 x 的高度（px，從基線算） */
export interface FontMetrics {
  ascent: number
  descent: number
  xHeight: number
}

/** zoom：放大的圖（viewBox 比畫面小）字高的進位跟著放大後的大小走 */
export type MeasureFont = ((style: CSSStyleDeclaration, zoom?: number) => FontMetrics) & { width: (text: string, style: CSSStyleDeclaration) => number }

/** 量字型。一次匯出共用一個：同一種字只量一次 */
export function fontMeasurer(): MeasureFont {
  const cache = new Map<string, FontMetrics>()
  let ctx: CanvasRenderingContext2D | null | undefined
  const use = (style: CSSStyleDeclaration, size: number) => {
    if (ctx === undefined) ctx = document.createElement('canvas').getContext?.('2d') ?? null
    if (ctx) ctx.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`
    return ctx
  }
  const sizeOf = (style: CSSStyleDeclaration) => parseFloat(style.fontSize) || 16
  const measure = (style: CSSStyleDeclaration, zoom = 1): FontMetrics => {
    const key = `${style.fontStyle}|${style.fontWeight}|${style.fontSize}|${style.fontFamily}|${zoom}`
    const known = cache.get(key)
    if (known) return known
    const size = sizeOf(style)
    const m = use(style, size * zoom)?.measureText?.('x')
    const metrics = m?.fontBoundingBoxAscent
      ? { ascent: m.fontBoundingBoxAscent / zoom, descent: m.fontBoundingBoxDescent / zoom, xHeight: m.actualBoundingBoxAscent / zoom }
      : { ascent: size * 0.95, descent: size * 0.25, xHeight: size * 0.54 } // 沒有 canvas 的環境：一般黑體的比例
    cache.set(key, metrics)
    return metrics
  }
  return Object.assign(measure, { width: (text: string, style: CSSStyleDeclaration) => use(style, sizeOf(style))?.measureText?.(text)?.width ?? text.length * sizeOf(style) * 0.6 })
}

/** dominant-baseline / alignment-baseline 指的那條線在基線上方多少 px */
export function baselineShift(style: CSSStyleDeclaration, measure: MeasureFont, zoom = 1): number {
  const own = style.dominantBaseline
  const name = own && own !== 'auto' ? own : style.alignmentBaseline
  if (!name || /^(auto|baseline|alphabetic)$/.test(name)) return 0
  const { ascent, descent, xHeight } = measure(style, zoom)
  if (name === 'central') return (ascent - descent) / 2
  if (name === 'middle') return xHeight / 2
  if (name === 'mathematical') return ascent / 2
  if (name === 'hanging') return ascent * 0.8
  if (/before|top/.test(name)) return ascent
  if (/after|bottom|ideographic/.test(name)) return -descent
  return 0
}

/** 省略號的規則：右邊到哪裡為止；多行的（line-clamp）最後一行從哪裡開始、底到哪裡 */
export interface Cut {
  right: number
  lastLine?: number
  bottom?: number
  /** 已經寫過省略號，後面的字不畫 */
  done: boolean
}

export interface TextRun {
  text: string
  /** 畫面座標 */
  left: number
  right: number
  baseline: number
  top: number
  bottom: number
}

const SPACE = /[ \t\n\r\f]/
const isPre = (style: CSSStyleDeclaration) => /^(pre|break-spaces)/.test(style.whiteSpace) && style.whiteSpace !== 'pre-line'

/** 畫面上看到的字：空白收成一格、大小寫轉換 */
function shown(text: string, style: CSSStyleDeclaration): string {
  const kept = isPre(style) ? text.replace(/[\n\r\f]/g, '') : text.replace(/[ \t\n\r\f]+/g, ' ')
  if (style.textTransform === 'uppercase') return kept.toUpperCase()
  if (style.textTransform === 'lowercase') return kept.toLowerCase()
  if (style.textTransform === 'capitalize') return kept.replace(/(^|\s)(\S)/g, (_, gap: string, c: string) => gap + c.toUpperCase())
  return kept
}

/** 一個文字節點在畫面上的每一行。行首行尾的空白不算（位置從第一個看得到的字開始） */
export function textRuns(node: Text, style: CSSStyleDeclaration, measure: MeasureFont, cut?: Cut): TextRun[] {
  const raw = node.data
  if (cut?.done || ![...raw].some((c) => !SPACE.test(c))) return []
  const range = document.createRange()
  // 沒有版面資訊的環境（jsdom、SSR）量不到文字位置
  if (typeof range.getClientRects !== 'function') return []
  const rectOf = (from: number, to: number) => {
    range.setStart(node, from)
    range.setEnd(node, to)
    return range.getBoundingClientRect()
  }
  const whole = rectOf(0, raw.length)
  if (!(whole.width > 0)) return []
  const { ascent, descent } = measure(style)
  const glyph = ascent + descent

  // 只有一行的不用逐字找
  const lines: [number, number][] = []
  if (whole.height < glyph * 1.6) lines.push([0, raw.length])
  else {
    let [from, top, bottom] = [0, NaN, NaN]
    for (let i = 0; i < raw.length; ) {
      const next = i + (raw.codePointAt(i)! > 0xffff ? 2 : 1)
      const r = rectOf(i, next)
      if (r.width > 0) {
        if (r.top >= bottom - 1 || r.bottom <= top + 1) {
          lines.push([from, i])
          from = i
        }
        ;[top, bottom] = [r.top, r.bottom]
      }
      i = next
    }
    lines.push([from, raw.length])
  }

  const runs: TextRun[] = []
  for (let [from, to] of lines) {
    while (from < to && SPACE.test(raw[from])) from++
    while (to > from && SPACE.test(raw[to - 1])) to--
    if (from === to || cut?.done) continue
    const r = rectOf(from, to)
    let [text, right] = [raw.slice(from, to), r.right]
    if (cut && (cut.bottom === undefined || (r.top + r.bottom) / 2 > cut.lastLine!)) {
      if (cut.bottom !== undefined && r.top >= cut.bottom - 1) continue
      const dots = '…'
      const room = cut.right - measure.width(dots, style)
      const more = to < raw.length && raw.slice(to).trim() !== ''
      if (r.right > room + 0.5 || (cut.bottom !== undefined && more)) {
        let end = to
        // 至少留一個字
        while (end > from + 1 && rectOf(from, end).right > room + 0.01) end -= /[\udc00-\udfff]/.test(raw[end - 1]) ? 2 : 1
        while (end > from + 1 && SPACE.test(raw[end - 1])) end--
        right = rectOf(from, end).right + measure.width(dots, style)
        text = raw.slice(from, end) + dots
        cut.done = true
      }
    }
    runs.push({ text: shown(text, style), left: r.left, right, top: r.top, bottom: r.bottom, baseline: r.top + (r.height * ascent) / glyph })
  }
  return runs
}

/** 文字的樣式寫成屬性 */
export function fontAttrs(style: CSSStyleDeclaration): Record<string, string | number | undefined> {
  const spacing = parseFloat(style.letterSpacing)
  return {
    'font-family': style.fontFamily || undefined,
    'font-size': parseFloat(style.fontSize) || undefined,
    'font-weight': style.fontWeight && style.fontWeight !== '400' && style.fontWeight !== 'normal' ? style.fontWeight : undefined,
    'font-style': style.fontStyle && style.fontStyle !== 'normal' ? style.fontStyle : undefined,
    'letter-spacing': spacing || undefined,
    // 等寬數字不是 SVG 的屬性，只能寫在 style
    style: style.fontVariantNumeric && style.fontVariantNumeric !== 'normal' ? `font-variant-numeric:${style.fontVariantNumeric}` : undefined,
  }
}

/** 一段文字 → <text>。靠右、置中的用同一側對齊：換了字型（檔案在別台電腦打開）還是對得齊 */
export function textElement(run: TextRun, style: CSSStyleDeclaration, at: { x: number; y: number }, decoration = ''): SVGTextElement | null {
  const paint = toPaint(style.color)
  if (!paint) return null
  const anchor = /(right|end)$/.test(style.textAlign) ? 'end' : /center$/.test(style.textAlign) ? 'middle' : undefined
  const x = anchor === 'end' ? run.right : anchor === 'middle' ? (run.left + run.right) / 2 : run.left
  const node = el('text', { x: x + at.x, y: run.baseline + at.y, 'text-anchor': anchor, ...paintAttrs('fill', paint), ...fontAttrs(style), 'text-decoration': decoration || undefined })
  if (isPre(style) && / {2}/.test(run.text)) node.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
  node.textContent = run.text
  return node
}

/** 直書時直立的字：中日韓文字與全形符號；括號與英數字要轉 90 度 */
const UPRIGHT = /[\u1100-\u11ff\u2e80-\u2fff\u3001-\u3007\u3021-\u30fa\u3400-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff01-\uff60\u{1f300}-\u{3ffff}]/u
const TURNED = /[\uff08\uff09\uff3b\uff3d\uff5b\uff5d]/

/** 直書的文字（writing-mode: vertical-rl）：直立的一個字一個 <text>，英數字轉 90 度 */
export function verticalText(node: Text, style: CSSStyleDeclaration, measure: MeasureFont, at: { x: number; y: number }): SVGTextElement[] {
  const paint = toPaint(style.color)
  const range = document.createRange()
  if (!paint || typeof range.getClientRects !== 'function') return []
  const { ascent, descent } = measure(style)
  const em = parseFloat(style.fontSize) || 16
  const parts: { text: string; upright: boolean; top: number; bottom: number; x: number }[] = []
  let i = 0
  for (const char of node.data) {
    range.setStart(node, i)
    range.setEnd(node, (i += char.length))
    const r = range.getBoundingClientRect()
    if (!(r.height > 0)) continue
    const upright = UPRIGHT.test(char) && !TURNED.test(char)
    const [prev, x] = [parts[parts.length - 1], (r.left + r.right) / 2]
    // 前後的空白不算進範圍，字才會在正中間
    if (prev && !upright && !prev.upright && Math.abs(prev.x - x) < 1) {
      prev.text += char
      if (!SPACE.test(char)) prev.bottom = r.bottom
    } else if (!SPACE.test(char)) {
      parts.push({ text: char, upright, top: r.top, bottom: r.bottom, x })
    }
  }
  return parts.map((p) => {
    const [x, y] = [p.x + at.x, (p.top + p.bottom) / 2 + at.y]
    // 有直書資料的字型一個字佔正好一格，基線在格子的 0.88 處；沒有的佔整個字高
    const down = p.upright && p.bottom - p.top < (ascent + descent) * 0.95 ? em * 0.88 - (p.bottom - p.top) / 2 : (ascent - descent) / 2
    const t = el('text', {
      x,
      y: y + down,
      'text-anchor': 'middle',
      transform: p.upright ? undefined : `rotate(90 ${num(x)} ${num(y)})`,
      ...paintAttrs('fill', paint),
      ...fontAttrs(style),
    })
    t.textContent = p.text.trim()
    return t
  })
}
