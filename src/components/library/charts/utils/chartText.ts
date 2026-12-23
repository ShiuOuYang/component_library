/**
 * 圖表共用的文字工具：估算文字寬度、在色塊上挑看得清楚的文字色
 */

import * as d3 from 'd3'
import { clipNames, textWidth as estimateTextWidth } from '../../shared/textClip'

export { estimateTextWidth }

/**
 * 色塊（長條、扇形）上的文字要用深色還是白色：依底色的相對亮度（WCAG）選對比較高的那個。
 * 解析不了的顏色（例如沒解開的 CSS 變數）回傳白色。
 */
export function readableTextColor(background: string): '#ffffff' | '#111827' {
  const c = d3.color(background)?.rgb()
  if (!c) return '#ffffff'
  const lin = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const L = 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b)
  // 白字對比 (1.05) / (L + 0.05)；深字（#111827，L≈0.012）對比 (L + 0.05) / 0.062
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.062 ? '#ffffff' : '#111827'
}

/** 標題放不下就截短；截短了 full 才有值，是完整的文字（放進 <title>，滑過可看） */
export function fitLabel(text: string, maxWidth: number, fontSize: number): { text: string; full: string | null } {
  const shown = truncateText(text, maxWidth, (s) => estimateTextWidth(s, fontSize))
  return { text: shown, full: shown === text ? null : text }
}

/** 圖塊裡的名稱：放不下就截短，連兩個字都放不下就不寫（剩一個字加「…」看不出是什麼，完整名稱在提示框裡） */
export function insideNames(names: readonly string[], room: number | readonly number[], fontSize: number): string[] {
  return clipNames(names, room, { size: fontSize, min: 0 }).map((s, i) => (s !== names[i] && Array.from(s).length < 3 ? '' : s))
}

/** 依量測函式截斷文字，超出時補「…」（二分找放得下的最長前綴）；量不到字型時用 estimateTextWidth */
export function truncateText(text: string, maxWidth: number, measure: (s: string) => number): string {
  if (measure(text) <= maxWidth) return text
  const chars = Array.from(text)
  let lo = 0
  let hi = chars.length
  // 二分找最長的前綴
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (measure(chars.slice(0, mid).join('') + '…') <= maxWidth) lo = mid
    else hi = mid - 1
  }
  return lo > 0 ? chars.slice(0, lo).join('') + '…' : ''
}
