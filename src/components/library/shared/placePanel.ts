/**
 * 跟著按鈕、輸入框的面板放哪裡看得到：`v-stay-in-view` 的計算部分
 *
 * CSS 寫的位置是第一選擇（`top-full mt-1` 就是下方、離 4px）。放不下才換到對面，兩邊都放不下就放大的那一邊、
 * 縮矮一點自己捲；左右超出畫面就往回移。
 * @internal
 */
import type { Box } from './clipBox'

/** 面板在觸發元素的哪一邊 */
export type Side = 'below' | 'above' | 'right' | 'left'

/** 移回來之後離畫面邊緣多遠（px） */
export const EDGE = 8
/** 再擠也留這麼高：兩列 */
const LOWEST = 64
/** 已經打開的還有這麼高就不換邊：打字篩選、資料載入完變高時，清單不要跳來跳去 */
const ENOUGH = 128
/** 小數、框線的誤差 */
const NEAR = 2

const OPPOSITE: Record<Side, Side> = { below: 'above', above: 'below', right: 'left', left: 'right' }

/** 左右超出畫面時要移多少（px）；沒有超出就是 0 */
export function shiftIntoView(left: number, right: number, view: number, gap = EDGE): number {
  const shift = right > view ? view - gap - right : 0
  return left + shift < 0 ? gap - left : shift
}

/** CSS 把面板擺在哪一邊；疊在一起的（自己寫的位置）沒有 */
export function sideOf(anchor: Box, panel: Box): Side | null {
  if (panel.top >= anchor.bottom - NEAR) return 'below'
  if (panel.bottom <= anchor.top + NEAR) return 'above'
  if (panel.left >= anchor.right - NEAR) return 'right'
  if (panel.right <= anchor.left + NEAR) return 'left'
  return null
}

export interface PanelInput {
  /** 觸發元素：面板跟著它 */
  anchor: Box
  /** 照 CSS 擺的位置與原本的大小（還沒移、還沒縮） */
  panel: Box
  /** 看得到的範圍 */
  view: Box
  /** 現在在哪一邊；剛打開時沒有 */
  side?: Side | null
}

export interface PanelSpot {
  side: Side | null
  left: number
  /** 還沒往回移之前的 `left`：觸發元素左右移動時，照這個重算 */
  from: number
  /** 上緣；`side` 是 above 時是下緣，縮矮、變高時貼著觸發元素的那一邊不動 */
  y: number
  /** 最高多高 */
  room: number
}

export function placePanel({ anchor, panel, view, side }: PanelInput): PanelSpot {
  const width = panel.right - panel.left
  const height = panel.bottom - panel.top
  const natural = sideOf(anchor, panel)
  const top = view.top + EDGE
  const bottom = view.bottom - EDGE
  /** 觸發元素捲到畫面外了：面板跟著它走，不要留在畫面邊緣 */
  const gone = anchor.bottom < view.top || anchor.top > view.bottom
  const inView = (left: number) => left + shiftIntoView(left - view.left, left + width - view.left, view.right - view.left)
  /** 沒有上下邊可換的：整塊留在畫面裡 */
  const within = (left: number, to: Side | null): PanelSpot => ({
    side: to,
    left: inView(left),
    from: left,
    y: gone ? panel.top : Math.max(top, Math.min(panel.top, bottom - height)),
    room: Math.max(LOWEST, bottom - top),
  })
  if (!natural) return within(panel.left, null)

  const gap = {
    below: panel.top - anchor.bottom,
    above: anchor.top - panel.bottom,
    right: panel.left - anchor.right,
    left: anchor.left - panel.right,
  }[natural]
  const rooms: Record<Side, number> = {
    below: bottom - anchor.bottom - gap,
    above: anchor.top - gap - top,
    right: view.right - EDGE - anchor.right - gap,
    left: anchor.left - gap - view.left - EDGE,
  }
  /** 放不下，而且對面放得下、或大得多才換 */
  const choose = (from: Side, needed: number): Side => {
    const other = rooms[OPPOSITE[from]]
    return needed > rooms[from] && (needed <= other || other > rooms[from] + LOWEST) ? OPPOSITE[from] : from
  }

  let to = side ?? natural
  if (natural === 'right' || natural === 'left') {
    // 左右都放不下（手機）：改放上下
    if (to === 'right' || to === 'left') to = choose(to, width)
    if ((to === 'right' || to === 'left') && width > rooms[to]) to = 'below'
    if (to === 'right' || to === 'left') return within(to === 'right' ? anchor.right + gap : anchor.left - gap - width, to)
  }
  to = choose(to, side ? Math.min(height, ENOUGH) : height)
  const room = Math.max(LOWEST, rooms[to])
  const from = natural === 'right' || natural === 'left' ? anchor.left : panel.left
  let y = to === 'below' ? anchor.bottom + gap : anchor.top - gap
  // 上下都只剩一點點（橫拿手機打字）：寧可蓋住觸發元素，也要看得到
  if (rooms[to] < LOWEST && !gone) y = to === 'below' ? Math.max(top, bottom - Math.min(height, room)) : Math.min(bottom, top + Math.min(height, room))
  return { side: to, left: inView(from), from, y, room }
}
