/**
 * 圖表外框的版面（純函式）：圖例排列、連續 X 軸的刻度文字
 * @internal
 */
import type * as d3 from 'd3'
import type { ChptLocale } from '../../../shared/locale'
import { estimateTextWidth, truncateText } from '../../utils/chartText'
import { timeTickFormat } from '../../utils/timeTicks'
import type { XScale } from '../../types/chart.types'
import type { LegendItem } from './types'

/** 圖例文字大小（text-sm） */
export const LEGEND_FONT = 14
/** 圖例一列的高度 */
export const LEGEND_ROW = 20
/** 圖例色塊佔的寬度（色塊 15 + 間隔 5） */
export const LEGEND_SYMBOL = 20
const LEGEND_GAP = 16
/** 圖例色塊的高度：最後一列只算到色塊底 */
const LEGEND_BOX = 15

export interface PlacedLegendItem extends LegendItem {
  /** 相對那一列左緣 */
  x: number
  /** 放得下的文字（太長時截短） */
  text: string
}

export interface LegendRow {
  items: PlacedLegendItem[]
  width: number
}

/**
 * 圖例依文字寬度排成一列或好幾列
 * @description 原本每一項固定 100px：名稱長的疊在一起、短的隔很開，項目多時兩端超出圖外
 */
export function layoutLegend(items: readonly LegendItem[], maxWidth: number): LegendRow[] {
  const rows: LegendRow[] = []
  const room = Math.max(LEGEND_SYMBOL + LEGEND_FONT * 3, maxWidth)
  const measure = (s: string) => estimateTextWidth(s, LEGEND_FONT)
  for (const item of items) {
    const text = truncateText(item.label, room - LEGEND_SYMBOL, measure)
    const w = LEGEND_SYMBOL + measure(text)
    let row = rows[rows.length - 1]
    if (!row || row.width + LEGEND_GAP + w > room) rows.push((row = { items: [], width: 0 }))
    const x = row.items.length ? row.width + LEGEND_GAP : 0
    row.items.push({ ...item, x, text })
    row.width = x + w
  }
  return rows
}

/** 圖例的高度 */
export const legendHeight = (rows: number): number => (rows ? (rows - 1) * LEGEND_ROW + LEGEND_BOX : 0)

/** 連續 X 軸刻度的文字：有給格式就用；時間軸用語系的寫法；數值由 d3 依刻度間隔決定小數位 */
export function continuousTickText(xs: XScale, count: number, format: ((v: never) => string) | null | undefined, locale: ChptLocale): (v: unknown) => string {
  if (format) return (v) => String(format(v as never) ?? '')
  const scale = xs as d3.ScaleContinuousNumeric<number, number>
  if ((scale.domain()[0] as unknown) instanceof Date) return timeTickFormat(locale) as (v: unknown) => string
  return scale.tickFormat(count) as (v: unknown) => string
}
