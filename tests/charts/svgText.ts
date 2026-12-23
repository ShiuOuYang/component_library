import { estimateTextWidth } from '@/components/library/charts/utils/chartText'

/** 一段 SVG 文字大概占的範圍（SVG 座標）；jsdom 量不到字，寬度用估的 */
export interface TextBox {
  text: string
  left: number
  right: number
  top: number
  bottom: number
  el: Element
}

const num = (v: string | null | undefined) => parseFloat(v ?? '') || 0
/** 長度：px 或 em（字級的幾倍） */
const len = (v: string | null, size: number) => num(v) * (v?.trim().endsWith('em') ? size : 1)

/** transform（屬性或行內樣式）的位移；有旋轉、縮放就回傳 null */
function shiftOf(el: Element): [number, number] | null {
  let [x, y] = [0, 0]
  for (const raw of [el.getAttribute('transform'), (el as SVGElement).style.transform])
    for (const [, name, args] of (raw ?? '').matchAll(/(\w+)\(([^)]*)\)/g)) {
      const v = args.split(/[\s,]+/).filter(Boolean).map(parseFloat)
      if (name === 'translate') [x, y] = [x + v[0], y + (v[1] ?? 0)]
      else if (name === 'rotate' ? v[0] % 360 !== 0 : name === 'scale' ? v.some((k) => k !== 1) : true) return null
    }
  return [x, y]
}

/** 畫出來的字：不含截短時附的 <title> */
export const shownText = (el: Element): string =>
  Array.from(el.childNodes)
    .filter((c) => c.nodeType === 3 || (c.nodeType === 1 && (c as Element).tagName !== 'title'))
    .map((c) => c.textContent ?? '')
    .join('')
    .trim()

/** 看得見的文字各在哪裡；轉過、縮放過的略過 */
export function textBoxes(svg: Element): TextBox[] {
  const out: TextBox[] = []
  for (const el of Array.from(svg.querySelectorAll('text'))) {
    let [dx, dy] = [0, 0]
    let [size, anchor, baseline] = [0, '', '']
    let skip = false
    for (let n: Element | null = el; n && n !== svg; n = n.parentElement) {
      const s = (n as SVGElement).style
      const opacity = s.opacity || n.getAttribute('opacity')
      if (s.display === 'none' || s.visibility === 'hidden' || (opacity && num(opacity) < 0.15)) skip = true
      const shift = shiftOf(n)
      if (!shift) skip = true
      else [dx, dy] = [dx + shift[0], dy + shift[1]]
      size ||= num(s.fontSize || n.getAttribute('font-size'))
      anchor ||= s.textAnchor || (n.getAttribute('text-anchor') ?? '')
      baseline ||= s.dominantBaseline || (n.getAttribute('dominant-baseline') ?? '')
    }
    if (skip) continue
    size ||= 12
    const spans = Array.from(el.querySelectorAll('tspan')).filter((t) => t.hasAttribute('x'))
    // 一行一個 tspan 時，dy 是接著上一行往下算的
    let drop = 0
    for (const part of spans.length ? spans : [el]) {
      drop += len(part.getAttribute('dy'), size)
      const text = shownText(part)
      if (!text) continue
      const x = num(part.getAttribute('x') ?? el.getAttribute('x')) + len(part.getAttribute('dx'), size) + dx
      const y = num(part.getAttribute('y') ?? el.getAttribute('y')) + drop + dy + (/central|middle/.test(baseline) ? size * 0.35 : 0)
      const w = estimateTextWidth(text, size)
      const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x
      out.push({ text, left, right: left + w, top: y - size * 0.8, bottom: y, el: part })
    }
  }
  return out
}

/** 收不收滑鼠事件：看最近一個有寫 pointer-events 的（自己或外層） */
function catches(el: Element, svg: Element): boolean {
  for (let n: Element | null = el; n && n !== svg; n = n.parentElement) {
    const own = n.getAttribute('pointer-events') || (n as SVGElement).style.pointerEvents || (n.classList.contains('pointer-events-none') ? 'none' : '')
    if (own) return own !== 'none'
  }
  return true
}

/** (x, y) 上最上層、收得到滑鼠事件的方塊、圓或文字（SVG 座標）；轉過、縮放過的略過 */
export function shapeAt(svg: Element, x: number, y: number): Element | null {
  const texts = new Map(textBoxes(svg).map((t) => [t.el.closest('text')!, t]))
  const hit = (el: Element): boolean => {
    if (el.tagName === 'text') {
      const t = texts.get(el as SVGTextElement)
      return !!t && x >= t.left && x <= t.right && y >= t.top && y <= t.bottom
    }
    if (el.closest('defs, clipPath, mask') || (el.getAttribute('fill') === 'none' && !el.hasAttribute('pointer-events'))) return false
    let [dx, dy] = [x, y]
    for (let n: Element | null = el; n && n !== svg; n = n.parentElement) {
      const shift = shiftOf(n)
      if (!shift || (n as SVGElement).style.display === 'none') return false
      ;[dx, dy] = [dx - shift[0], dy - shift[1]]
    }
    const at = (name: string) => num(el.getAttribute(name))
    if (el.tagName === 'circle') return Math.hypot(dx - at('cx'), dy - at('cy')) <= at('r')
    return dx >= at('x') && dx <= at('x') + at('width') && dy >= at('y') && dy <= at('y') + at('height')
  }
  return Array.from(svg.querySelectorAll('rect, circle, text')).reverse().find((el) => catches(el, svg) && hit(el)) ?? null
}

const brief = (t: TextBox) => t.text.slice(0, 12)
/** 截短的（「…」在前面、中間或後面） */
export const isClipped = (t: TextBox) => t.text.includes('…')
/** 截短後長得一樣、分不出是哪一個的名稱；同一個名稱寫在兩個地方不算 */
export function lookalikes(texts: TextBox[]): string[] {
  // 分兩行寫的看整個名稱
  const clipped = [...new Set(texts.filter(isClipped).map((t) => t.el.closest('text')!))]
  const full = (el: Element) => el.querySelector('title')?.textContent
  return clipped.filter((a, i) => clipped.slice(0, i).some((b) => shownText(a) === shownText(b) && (!full(a) || full(a) !== full(b)))).map(shownText)
}
/** 字寬是估的，差一點不算 */
const slack = (...ts: TextBox[]) => 2 + Math.min(...ts.map((t) => t.right - t.left)) * 0.12

/** 寫到圖外面的文字 */
export const outside = (texts: TextBox[], width: number) => texts.filter((t) => t.left < -slack(t) || t.right > width + slack(t)).map(brief)
/** 互相壓住的文字 */
export const overlaps = (texts: TextBox[]) =>
  texts.flatMap((a, i) =>
    texts
      .slice(i + 1)
      .filter((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > slack(a, b) && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
      // 同一個字在同一個位置畫兩次（描邊用）不算
      .filter((b) => a.text !== b.text || Math.abs(a.left - b.left) >= 1)
      .map((b) => `${brief(a)} × ${brief(b)}`)
  )
