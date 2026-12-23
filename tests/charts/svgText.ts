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
      const text = Array.from(part.childNodes)
        .filter((c) => c.nodeType === 3 || (c.nodeType === 1 && (c as Element).tagName !== 'title'))
        .map((c) => c.textContent ?? '')
        .join('')
        .trim()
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

const brief = (t: TextBox) => t.text.slice(0, 12)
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
