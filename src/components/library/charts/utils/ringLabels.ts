/**
 * 圓外面的名稱（玫瑰圖、環狀熱圖）：放在哪裡、寫得下多少（純函式）
 * @internal
 */
import { clipNames } from '../../shared/textClip'
import { estimateTextWidth } from './chartText'

export interface RingLabel {
  /** 第幾個 */
  i: number
  /** 名稱的中心，相對圓心 */
  x: number
  y: number
  text: string
  /** 截短了才有：完整的名稱 */
  full: string | null
}

export interface RingLabelOptions {
  /** 第 i 個的角度（弧度，0 在正上方、順時針） */
  angle: (i: number) => number
  /** 圓的半徑：名稱不壓到圓 */
  radius: number
  /** 名稱的中心離圓多遠；兩側的長名稱往外推，不壓到圓 */
  offset: number
  /** 圓心離圖的左右邊緣多遠 */
  half: number
  fontSize: number
  /** 隔幾個標一個 */
  every?: number
  /** 一定要標的那一個（滑到的）：壓到的其他名稱讓開 */
  front?: number | null
}

/** 離圖的邊緣、離圓至少這麼多 */
const EDGE = 2
/** 同一個高度的兩個名稱至少隔這麼遠 */
const GAP = 4

/** 圓的左右兩側要留多寬給名稱：照最長的，至少 min，最多佔圖寬的 22%（再多圓就太小了） */
export function ringSide(names: readonly string[], fontSize: number, { min, beside, width }: { min: number; beside: number; width: number }): number {
  const widest = names.reduce((m, s) => Math.max(m, estimateTextWidth(s, fontSize)), 0)
  return Math.max(min, Math.min(Math.ceil(widest) + beside, width * 0.22))
}

/** 圓外面要標哪幾個名稱、寫什麼：放不下就截短，互相壓到的不標 */
export function ringLabels(names: readonly string[], { angle, radius, offset, half, fontSize, every = 1, front = null }: RingLabelOptions): RingLabel[] {
  const limit = half - EDGE
  const placed: (RingLabel & { w: number })[] = []
  const order = names.map((_n, i) => i).filter((i) => i !== front && i % every === 0)
  if (front !== null && front >= 0 && front < names.length) order.unshift(front)
  const spots = order.map((i) => {
    const sin = Math.sin(angle(i))
    const y = -Math.cos(angle(i)) * (radius + offset)
    const natural = Math.abs(sin) * (radius + offset)
    // 正上、正下方置中；兩側的從圓的邊緣往外寫（名稱最靠近圓心的那一緣，圓有多寬）
    const side = Math.abs(sin) < 0.05 ? 0 : Math.sign(sin)
    const near = Math.max(0, Math.abs(y) - fontSize / 2)
    const chord = near < radius ? Math.sqrt(radius ** 2 - near ** 2) + 1 : EDGE
    return { i, y, natural, side, chord, room: side ? Math.min(2 * (limit - natural), limit - chord) : 2 * limit }
  })
  const texts = clipNames(spots.map((s) => names[s.i]), spots.map((s) => s.room), { size: fontSize, min: 0 })
  spots.forEach(({ i, y, natural, side, chord }, k) => {
    const text = texts[k]
    if (text === '…') return
    const w = estimateTextWidth(text, fontSize) / 2
    const x = side ? side * Math.max(natural, chord + w) : 0
    if (placed.some((p) => Math.abs(p.y - y) < fontSize * 1.1 && Math.abs(p.x - x) < p.w + w + GAP)) return
    placed.push({ i, x, y, text, full: text === names[i] ? null : names[i], w })
  })
  return placed.sort((a, b) => a.i - b.i).map(({ w: _w, ...label }) => label)
}
