/**
 * 圖表標題放哪裡：右上角的按鈕會蓋到時讓到左邊，左邊放不下就排成兩行
 */
import type { ChartMargin } from '../types/chart.types'
import { estimateTextWidth, fitLabel } from './chartText'

/** 標題的文字大小（與元件樣式一致） */
const FONT = 18
/** 右上角的按鈕、選取合計：離頂端 8、高約 26 */
const BOX_TOP = 8
const BOX_HEIGHT = 26
/** 排成兩行時：標題的基線、第二行的頂端，上方至少要留多高 */
const FIRST_LINE = 21
const SECOND_LINE = 29
const TWO_LINES = SECOND_LINE + BOX_HEIGHT
/** 剩下不到這麼寬時，標題截到看不出是什麼，乾脆不畫 */
const MIN_WIDTH = 40

export interface PlacedTitle {
  text: string
  /** 截短時才有值，是完整的標題 */
  full: string | null
  /** 繪圖區座標 */
  x: number
  y: number
  anchor: 'start' | 'middle'
}

/**
 * 圖表標題放哪裡：在繪圖區上方置中；右上角有東西會蓋到時讓到左邊，左邊放不下就排成兩行
 * @param box 右上角的東西多寬（離右緣 8px）；沒有東西時為 0
 * @returns title 標題（沒有標題時為 null）；boxTop 右上角的東西離頂端多遠；wrapped 是否排成兩行
 * @internal
 */
export function placeTitle(title: string, width: number, { left, right, top }: ChartMargin, box: number): { title: PlacedTitle | null; boxTop: number; wrapped: boolean } {
  if (!title) return { title: null, boxTop: BOX_TOP, wrapped: false }
  const plot = Math.max(0, width - left - right)
  const y = -Math.max(6, Math.min(30, top - 20))
  const fitted = fitLabel(title, plot + 2 * Math.min(left, right) - 8, FONT)
  const centered: PlacedTitle | null = fitted.text ? { ...fitted, x: plot / 2, y, anchor: 'middle' } : null

  const end = left + (plot + estimateTextWidth(fitted.text, FONT)) / 2
  const room = width - BOX_TOP - box - 16
  if (!box || top + y - FONT >= BOX_TOP + BOX_HEIGHT || end <= room + 8) return { title: centered, boxTop: BOX_TOP, wrapped: false }

  const beside = fitLabel(title, room, FONT)
  if (beside.full !== null && top >= TWO_LINES) return { title: centered && { ...centered, y: FIRST_LINE - top }, boxTop: SECOND_LINE, wrapped: true }
  return { title: room < MIN_WIDTH ? null : { ...beside, x: BOX_TOP - left, y, anchor: 'start' }, boxTop: BOX_TOP, wrapped: false }
}
