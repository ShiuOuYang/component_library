/**
 * 圖上的文字彼此讓開（純函式）
 * @internal
 */
import { estimateTextWidth, fitLabel } from './chartText'

export type TextAnchor = 'start' | 'middle' | 'end'

/** 文字放哪裡：y 是基線 */
export interface TextSpot {
  x: number
  y: number
  anchor: TextAnchor
}

export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

export interface LabelRequest {
  text: string
  /** 可以放的位置，前面的優先 */
  spots: readonly TextSpot[]
  /** 這一行上面還寫了別的行：多占多高 */
  lead?: number
}

export interface PlaceOptions {
  fontSize: number
  /** 文字不能超出這個範圍；置中的文字會往內移 */
  within?: Pick<Box, 'left' | 'right'> & Partial<Box>
  /** 已經有字的地方 */
  taken?: readonly Box[]
  /** 圓點、長條：能讓就讓，讓不開時還是可以壓上去 */
  marks?: readonly Box[]
  /** 左右相鄰的文字至少隔幾 px */
  gap?: number
}

/** 往內移到剛好貼齊邊界時，浮點誤差不算超出 */
const EPS = 0.01

const hits = (a: Box, b: Box, gap: number) => a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom && b.top < a.bottom

/** 一段文字占的範圍 */
export function textBox(text: string, { x, y, anchor }: TextSpot, fontSize: number): Box {
  const w = estimateTextWidth(text, fontSize)
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2
  return { left, right: left + w, top: y - fontSize * 0.8, bottom: y + fontSize * 0.15 }
}

/** 置中的文字超出左右邊界時往內移；比整個範圍還寬就照原樣 */
export function slideInside(x: number, width: number, left: number, right: number): number {
  return width > right - left ? x : Math.min(Math.max(x, left + width / 2), right - width / 2)
}

/**
 * 依序替每段文字找一個不壓到別的文字的位置
 * @returns 每段文字放哪裡；都放不下時是 null（不寫，內容留給提示框）
 */
export function placeLabels(labels: readonly LabelRequest[], { fontSize, within, taken = [], marks = [], gap = 3 }: PlaceOptions): (TextSpot | null)[] {
  const used = [...taken]
  const { left = -Infinity, right = Infinity, top = -Infinity, bottom = Infinity } = within ?? {}
  return labels.map(({ text, spots, lead = 0 }) => {
    const width = estimateTextWidth(text, fontSize)
    const free = spots
      .map((s) => (s.anchor === 'middle' && within ? { ...s, x: slideInside(s.x, width, left, right) } : s))
      .map((spot) => {
        const box = textBox(text, spot, fontSize)
        return { spot, box: { ...box, top: box.top - lead } }
      })
      .filter(({ box }) => box.left >= left - EPS && box.right <= right + EPS && box.top >= top - EPS && box.bottom <= bottom + EPS && !used.some((u) => hits(box, u, gap)))
    const best = free.find(({ box }) => !marks.some((m) => hits(box, m, 0))) ?? free[0]
    if (!best) return null
    used.push(best.box)
    return best.spot
  })
}

/** 置中的軸標題：靠邊時往內移，比整張圖還寬就截短（full 是完整的文字，給 <title>） */
export function centeredLabel(text: string, center: number, width: number, fontSize: number): { text: string; full: string | null; x: number } {
  const label = fitLabel(text, width - 4, fontSize)
  return { ...label, x: slideInside(center, estimateTextWidth(label.text, fontSize), 2, width - 2) }
}
