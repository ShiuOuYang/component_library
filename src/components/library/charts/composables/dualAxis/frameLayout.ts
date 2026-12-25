/**
 * 圖表外框的版面（純函式）：圖例排列、刻度與刻度文字
 * @internal
 */
import type * as d3 from 'd3'
import type { ChptLocale } from '../../../shared/locale'
import { clipNames } from '../../../shared/textClip'
import { estimateTextWidth } from '../../utils/chartText'
import { countTicks, ticksFormat } from '../../utils/numberText'
import { timeTickFormat } from '../../utils/timeTicks'
import type { XScale, YScale } from '../../types/chart.types'
import type { LegendItem } from './types'

/** 圖例文字大小（text-sm） */
export const LEGEND_FONT = 14
/** 標題文字大小（text-xl） */
export const TITLE_FONT = 20
/** 圖例一列的高度 */
export const LEGEND_ROW = 20
/** 圖例可以點、而且是用手指點時的列高：上下兩項才不會按錯 */
export const LEGEND_ROW_TOUCH = 24
/** 圖例色塊佔的寬度（色塊 15 + 間隔 5） */
export const LEGEND_SYMBOL = 20
const LEGEND_GAP = 16
/** 圖例色塊的高度：最後一列只算到色塊底 */
export const LEGEND_BOX = 15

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
  const texts = clipNames(items.map((item) => item.label), room - LEGEND_SYMBOL, { size: LEGEND_FONT })
  items.forEach((item, i) => {
    const text = texts[i]
    const w = LEGEND_SYMBOL + estimateTextWidth(text, LEGEND_FONT)
    let row = rows[rows.length - 1]
    if (!row || row.width + LEGEND_GAP + w > room) rows.push((row = { items: [], width: 0 }))
    const x = row.items.length ? row.width + LEGEND_GAP : 0
    row.items.push({ ...item, x, text })
    row.width = x + w
  })
  return rows
}

/** 圖例的高度 */
export const legendHeight = (rows: number, rowHeight = LEGEND_ROW): number => (rows ? (rows - 1) * rowHeight + LEGEND_BOX : 0)

/**
 * 依繪圖區的高度決定 Y 刻度數量。d3 預設約 10 個，不管高度 ——
 * 分面圖裡 100px 高的小圖也塞 10 個，標籤疊成一團。約每 32px 一個
 */
export const yTickCountFor = (height: number): number => Math.max(2, Math.min(10, Math.floor(height / 32)))

export interface YAxisTicksOptions {
  scaleType?: string
  /** 資料是不是都是整數；刻度裡有小數時才會問 */
  whole?: () => boolean
  format?: ((v: number) => string) | null
}

/** 一側 Y 軸的刻度與寫法 */
export function yAxisTicks(ys: YScale, count: number, { scaleType, whole = () => false, format }: YAxisTicksOptions): { ticks: number[]; text: (v: number) => string } {
  const all = ys.ticks(count).map(Number)
  // 對數軸的刻度很密，d3 自己會留白不標字；自訂格式也只標它要標的那幾個，不然整排疊在一起
  const ticks = countTicks(all, () => scaleType !== 'log' && whole())
  const own: (v: number) => string = ticks.length < all.length ? ticksFormat(ticks) : ys.tickFormat(count)
  return { ticks, text: format ? (v) => (own(v) ? format(v) : '') : own }
}

/** 連續 X 軸刻度的文字：有給格式就用；時間軸用語系的寫法；數值由 d3 依刻度間隔決定小數位 */
export function continuousTickText(xs: XScale, count: number, format: ((v: never) => string) | null | undefined, locale: ChptLocale): (v: unknown) => string {
  if (format) return (v) => String(format(v as never) ?? '')
  const scale = xs as d3.ScaleContinuousNumeric<number, number>
  if ((scale.domain()[0] as unknown) instanceof Date) return timeTickFormat(locale) as (v: unknown) => string
  return scale.tickFormat(count) as (v: unknown) => string
}
