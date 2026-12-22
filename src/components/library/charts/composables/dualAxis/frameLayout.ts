/**
 * 圖表外框的版面（純函式）：圖例排列、X 刻度文字放不放得下、旋轉後佔多高
 * @internal
 */
import type * as d3 from 'd3'
import type { ChptLocale } from '../../../shared/locale'
import { estimateTextWidth, truncateText } from '../../utils/chartText'
import { timeTickFormat } from '../../utils/timeTicks'
import type { XScale } from '../../types/chart.types'
import type { LegendItem } from './types'

/** 刻度文字大小（與元件樣式一致） */
export const TICK_FONT = 12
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

// ===== X 刻度文字 =====

/** 旋轉的刻度文字從這裡開始（與 useFrameRenderers 設定的 dx、dy 一致：0.8em、0.15em） */
const ROTATE_DX = TICK_FONT * 0.8
const ROTATE_DROP = 9 + TICK_FONT * 0.4

const radians = (deg: number) => (Math.min(90, Math.abs(deg)) * Math.PI) / 180

/** 沒旋轉的刻度文字往下佔多高（刻度線 6 + 間隔 3 + 文字） */
export const TICK_HEIGHT = 22

/** 寬 width 的刻度文字轉 deg 度後，從 X 軸往下佔多高 */
export function rotatedHeight(width: number, deg: number): number {
  if (!deg) return TICK_HEIGHT
  const a = radians(deg)
  return Math.sin(a) * (width + ROTATE_DX) + Math.cos(a) * ROTATE_DROP
}

/** 反過來：往下只有 height、往旁邊只有 side 可用時，文字最寬能多寬 */
export function rotatedRoom(height: number, side: number, deg: number): number {
  const a = radians(deg)
  const down = (height - Math.cos(a) * ROTATE_DROP) / Math.sin(a) - ROTATE_DX
  const across = Math.cos(a) < 0.05 ? Infinity : side / Math.cos(a) - ROTATE_DX
  return Math.max(0, Math.min(down, across))
}

/** 連續 X 軸刻度的文字：有給格式就用；時間軸用語系的寫法；數值由 d3 依刻度間隔決定小數位 */
export function continuousTickText(xs: XScale, count: number, format: ((v: never) => string) | null | undefined, locale: ChptLocale): (v: unknown) => string {
  if (format) return (v) => String(format(v as never) ?? '')
  const scale = xs as d3.ScaleContinuousNumeric<number, number>
  if ((scale.domain()[0] as unknown) instanceof Date) return timeTickFormat(locale) as (v: unknown) => string
  return scale.tickFormat(count) as (v: unknown) => string
}

/**
 * 類別標籤放不放得下
 * @param widths 各標籤的寬度
 * @param step 相鄰兩個標籤的距離
 * @returns every 隔幾個標一個；max 每個標籤最寬多少（超過就截短）
 */
export function fitBandLabels(widths: readonly number[], step: number): { every: number; max: number } {
  const gap = 6
  const widest = widths.reduce((m, w) => Math.max(m, w), 0)
  if (!(step > 0) || widest + gap <= step) return { every: 1, max: Infinity }
  // 至少留約四個中文字；連四個字都放不下才隔幾個標一個
  const every = Math.max(1, Math.ceil((Math.min(widest, TICK_FONT * 4) + gap) / step))
  return { every, max: Math.max(0, step * every - gap) }
}

/**
 * 連續軸的刻度數：從 wanted 往下減，直到相鄰的標籤不重疊
 * @param ticksOf 給刻度數，回傳每個有文字的刻度的位置與文字
 */
export function fitTickCount(wanted: number, ticksOf: (n: number) => { at: number; text: string }[]): number {
  for (let n = wanted; n > 2; n--) {
    const list = ticksOf(n)
    const half = list.map((t) => estimateTextWidth(t.text, TICK_FONT) / 2)
    if (list.every((t, i) => i === 0 || Math.abs(t.at - list[i - 1].at) >= half[i] + half[i - 1] + 6)) return n
  }
  return Math.min(wanted, 2)
}
