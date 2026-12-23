/**
 * 匯出圖片：不是用底色、框線、文字組成的 HTML 元素 —— 表單元件、清單符號、圖示字型（圖表內部使用，沒有匯出）
 *
 * 瀏覽器自己畫的東西沒有樣式可以讀，照外觀畫一個差不多的；重點是值看得到
 * （圖上寫著門檻是多少，匯出的圖片也要看得到）。
 */
import { imageElement } from './exportSvg'
import { bordersOf, el, paintAttrs, roundRect, toPaint, type Box, type Paint, type Radii } from './exportPaint'
import { fontAttrs, type MeasureFont } from './exportText'

const px = (v: string) => parseFloat(v) || 0

/** 扣掉框線與內距 */
export function contentBox(style: CSSStyleDeclaration, box: Box): Box {
  const paddings = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft]
  const [top, right, bottom, left] = bordersOf(style).map((border, i) => border.width + px(paddings[i]))
  return { x: box.x + left, y: box.y + top, width: Math.max(0, box.width - left - right), height: Math.max(0, box.height - top - bottom) }
}

const round = (r: number): Radii => [[r, r], [r, r], [r, r], [r, r]]

/** 一行文字放在格子裡（垂直置中，太長的截掉） */
function lineIn(text: string, style: CSSStyleDeclaration, box: Box, measure: MeasureFont, paint: Paint | null): SVGTextElement | null {
  if (!text || !paint) return null
  const chars = [...text]
  while (chars.length > 1 && measure.width(chars.join(''), style) > box.width + 1) chars.pop()
  const { ascent, descent } = measure(style)
  // 跟瀏覽器一樣：行高比字高多出來的，上面那一半去掉小數
  const lineHeight = px(style.lineHeight) || ascent + descent
  const top = box.y + (box.height - lineHeight) / 2 + Math.floor((lineHeight - ascent - descent) / 2)
  const [end, middle] = [/(right|end)$/.test(style.textAlign), /center$/.test(style.textAlign)]
  const node = el('text', {
    x: end ? box.x + box.width : middle ? box.x + box.width / 2 : box.x,
    y: top + ascent,
    'text-anchor': end ? 'end' : middle ? 'middle' : undefined,
    ...paintAttrs('fill', paint),
    ...fontAttrs(style),
  })
  node.textContent = chars.join('')
  return node
}

/** 瀏覽器自己畫的外觀：深色、淺色各一套，強調色可以用 accent-color 換 */
function nativeColors(style: CSSStyleDeclaration) {
  const dark = /dark/.test(style.colorScheme)
  const accent = toPaint(style.accentColor === 'auto' ? '' : style.accentColor)?.color ?? (dark ? '#99c8ff' : '#0075ff')
  return { accent, paper: dark ? '#3b3b3b' : '#ffffff', track: dark ? '#3b3b3b' : '#efefef', line: dark ? '#858585' : '#767676', trackLine: dark ? '#858585' : '#b2b2b2', tick: dark ? '#202020' : '#ffffff' }
}

/** 勾選框、滑桿的底色與框線是瀏覽器畫的，樣式裡寫的不算 */
export const isNativeFace = (node: Element, style: CSSStyleDeclaration) => node instanceof HTMLInputElement && /^(checkbox|radio|range)$/.test(node.type) && style.appearance !== 'none'

function checkMark(node: HTMLInputElement, style: CSSStyleDeclaration, box: Box): SVGElement[] {
  const { accent, paper, line: edge, tick } = nativeColors(style)
  const size = Math.min(box.width, box.height)
  const [k, x, y] = [size / 13, box.x + (box.width - size) / 2, box.y + (box.height - size) / 2]
  const native = style.appearance !== 'none'
  const face: Box = { x: x + k / 2, y: y + k / 2, width: size - k, height: size - k }
  const parts: SVGElement[] = []
  const line = { stroke: node.checked ? accent : edge, 'stroke-width': k }
  if (node.type === 'radio') {
    if (native) parts.push(roundRect(face, round(face.width / 2), { fill: paper, ...line }))
    if (node.checked) parts.push(el('circle', { cx: x + size / 2, cy: y + size / 2, r: 4 * k, fill: native ? accent : (toPaint(style.color)?.color ?? accent) }))
    return parts
  }
  if (native) parts.push(roundRect(face, round(2 * k), { fill: node.checked ? accent : paper, ...line }))
  if (node.checked) {
    const d = `M${x + 3.2 * k} ${y + 6.8 * k}l${2.3 * k} ${2.3 * k}l${4.4 * k} ${-4.9 * k}`
    parts.push(el('path', { d, fill: 'none', stroke: native ? tick : '#ffffff', 'stroke-width': 1.8 * k }))
  }
  return parts
}

function slider(node: HTMLInputElement, style: CSSStyleDeclaration, box: Box): SVGElement[] {
  const { accent, track, trackLine } = nativeColors(style)
  const [min, max] = [Number(node.min || 0), Number(node.max || 100)]
  const ratio = max > min ? Math.min(1, Math.max(0, (Number(node.value) - min) / (max - min))) : 0
  const [r, cy] = [Math.min(8, box.height / 2), box.y + box.height / 2]
  const cx = box.x + r + (box.width - 2 * r) * ratio
  return [
    roundRect({ x: box.x + 1.5, y: cy - 3.5, width: Math.max(0, box.width - 3), height: 7 }, round(3.5), { fill: track, stroke: trackLine }),
    ratio > 0 ? roundRect({ x: box.x + 1, y: cy - 4, width: cx - box.x - 1, height: 8 }, round(4), { fill: accent }) : null,
    el('circle', { cx, cy, r: r - 0.4, fill: accent }),
  ].filter((part) => part !== null)
}

/** 沒有打字時顯示的提示文字用自己的顏色 */
const placeholderPaint = (node: Element, style: CSSStyleDeclaration) => {
  const own = getComputedStyle(node, '::placeholder')
  const paint = toPaint(own.color || style.color)
  return paint && { ...paint, opacity: paint.opacity * Number(own.opacity || 1) }
}

/** 表單元件的內容；不是表單元件時為 null */
export function controlParts(node: Element, style: CSSStyleDeclaration, box: Box, measure: MeasureFont): (SVGElement | null)[] | null {
  const inner = contentBox(style, box)
  if (node instanceof HTMLSelectElement) {
    const native = style.appearance !== 'none'
    // 瀏覽器畫的下拉選單，文字左邊還有 4px、箭頭在最右邊
    const text = node.selectedOptions[0]?.text.trim() ?? ''
    const label = lineIn(text, style, native ? { ...inner, x: inner.x + 4, width: inner.width - 4 } : inner, measure, toPaint(style.color))
    const [x, y] = [box.x + box.width - 13, box.y + box.height / 2 - 2]
    return [label, native && !node.multiple ? el('path', { d: `M${x} ${y}l4 4l4 -4`, fill: 'none', ...paintAttrs('stroke', toPaint(style.color)), 'stroke-width': 2.2 }) : null]
  }
  if (node instanceof HTMLTextAreaElement) {
    const lineHeight = px(style.lineHeight) || px(style.fontSize) * 1.2
    const [text, paint] = node.value ? [node.value, toPaint(style.color)] : [node.placeholder, node.placeholder ? placeholderPaint(node, style) : null]
    return text.split('\n').slice(0, Math.max(1, Math.floor(inner.height / lineHeight))).map((line, i) => lineIn(line, style, { ...inner, y: inner.y + i * lineHeight, height: lineHeight }, measure, paint))
  }
  if (node instanceof HTMLInputElement) {
    const { type, value, placeholder } = node
    if (type === 'checkbox' || type === 'radio') return checkMark(node, style, box)
    if (type === 'range') return slider(node, style, box)
    if (type === 'color') return [roundRect(inner, round(0), { fill: value })]
    if (type === 'hidden' || type === 'file' || type === 'image') return []
    if (value) return [lineIn(type === 'password' ? '•'.repeat(value.length) : value, style, inner, measure, toPaint(style.color))]
    return [placeholder ? lineIn(placeholder, style, inner, measure, placeholderPaint(node, style)) : null]
  }
  return null
}

/** 清單前面的符號（<summary> 的三角形、<li> 的圓點與編號） */
export function markerPart(node: Element, style: CSSStyleDeclaration, box: Box, measure: MeasureFont): SVGElement | null {
  const type = style.listStyleType
  const paint = toPaint(style.color)
  if (!paint || !type || type === 'none') return null
  const size = px(style.fontSize) || 16
  const inner = contentBox(style, box)
  const lineHeight = px(style.lineHeight) || size * 1.2
  const [y, inside] = [inner.y + lineHeight / 2, style.listStylePosition === 'inside']
  if (type.startsWith('disclosure')) {
    const [x, long, deep] = [inner.x, size * 0.66, size * 0.55]
    const d = type === 'disclosure-open' ? `M${x} ${y - deep / 2}h${long}l${-long / 2} ${deep}z` : `M${x} ${y - long / 2}v${long}l${deep} ${-long / 2}z`
    return el('path', { d, ...paintAttrs('fill', paint) })
  }
  if (type === 'disc' || type === 'circle' || type === 'square') {
    const r = size * 0.18
    const cx = inside ? inner.x + size * 0.35 : inner.x - size * 0.6
    if (type === 'square') return el('rect', { x: cx - r, y: y - r, width: 2 * r, height: 2 * r, ...paintAttrs('fill', paint) })
    return el('circle', { cx, cy: y, r, ...(type === 'disc' ? paintAttrs('fill', paint) : { fill: 'none', ...paintAttrs('stroke', paint) }) })
  }
  if (!type.startsWith('decimal')) return null
  const items = [...(node.parentElement?.children ?? [])].filter((c) => c.tagName === 'LI')
  const label = `${items.indexOf(node) + ((node.parentElement as HTMLOListElement | null)?.start || 1)}.`
  const width = measure.width(label, style)
  return lineIn(label, style, { x: inside ? inner.x : inner.x - width - size * 0.3, y: inner.y, width: width + 1, height: lineHeight }, measure, paint)
}

export const isIcon = (node: Element) => /(^|\s)material-(symbols|icons)/.test(node.getAttribute('class') ?? '')

/**
 * 圖示字型的圖示 → 一張小圖
 * @description 字型在匯出的檔案裡載不到，直接寫成文字會變成「chevron_right」。頁面上已經載入的字型 canvas 用得到，畫好再嵌進去
 */
export function iconPart(node: HTMLElement, style: CSSStyleDeclaration, at: { x: number; y: number }, measure: MeasureFont): SVGElement | null {
  const range = document.createRange()
  range.selectNodeContents(node)
  const r = range.getBoundingClientRect?.()
  const size = px(style.fontSize)
  // 字型沒載到時畫面上是一長串英文，那就不畫
  if (!r?.width || !size || r.width > size * 1.5) return null
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const k = 4
  canvas.width = Math.ceil(r.width * k)
  canvas.height = Math.ceil(r.height * k)
  const { ascent, descent } = measure(style)
  ctx.scale(k, k)
  // ChptIcon 的粗細寫在 font-variation-settings，canvas 只認 font-weight
  const weight = /["']wght["'] (\d+)/.exec(style.fontVariationSettings ?? '')?.[1] ?? style.fontWeight
  ctx.font = `${style.fontStyle} ${weight} ${style.fontSize} ${style.fontFamily}`
  ctx.fillStyle = style.color
  ctx.fillText((node.textContent ?? '').trim(), 0, (r.height * ascent) / (ascent + descent))
  return imageElement(canvas.toDataURL('image/png'), { x: r.left + at.x, y: r.top + at.y, width: canvas.width / k, height: canvas.height / k })
}
