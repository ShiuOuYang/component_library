/**
 * 熱力圖的資料與色階（純函式）
 */

import * as d3 from 'd3'
import { heatmapCellKey } from './heatmapSelection'

/** 同一格有好幾列時怎麼合併；last 用最後一列 */
export type HeatmapAggregate = 'last' | 'mean' | 'sum' | 'min' | 'max' | 'count'

type Row = Record<string, unknown>

/** 一格的資料 */
export interface HeatmapBucket {
  value: number | null
  /** 落在這一格的原始資料 */
  rows: Row[]
}

/**
 * 把欄位值讀成類別字串。
 *
 * band scale 的 domain 一定是字串（d3 內部也會 String() 一次），因此這裡提早統一轉型：
 * 資料與 xDomain / yDomain 兩邊都轉，數字與字串混用時才比對得到。
 */
export function readCategory(row: Row, field: string): string {
  const raw = row[field]
  return raw === null || raw === undefined ? '' : String(raw)
}

/** 把欄位值讀成數值；空值與非數字都視為「沒有資料」 */
export function readValue(row: Row, field: string): number | null {
  const raw = row[field]
  if (raw === null || raw === undefined || raw === '') return null
  const numeric = typeof raw === 'number' ? raw : Number(raw)
  return Number.isFinite(numeric) ? numeric : null
}

const COMBINE: Record<HeatmapAggregate, (values: number[], rows: number) => number | null> = {
  last: () => null, // 看最後一列，不在這裡算
  mean: (v) => d3.mean(v) ?? null,
  sum: (v) => (v.length ? d3.sum(v) : null),
  min: (v) => d3.min(v) ?? null,
  max: (v) => d3.max(v) ?? null,
  count: (_v, rows) => rows,
}

/** 依 x、y 分格並合併數值；鍵是 heatmapCellKey(x, y) */
export function bucketHeatmap(data: readonly Row[], fields: { x: string; y: string; value: string }, aggregate: HeatmapAggregate): Map<string, HeatmapBucket> {
  const buckets = new Map<string, HeatmapBucket>()
  for (const row of data) {
    const key = heatmapCellKey(readCategory(row, fields.x), readCategory(row, fields.y))
    const bucket = buckets.get(key)
    if (bucket) bucket.rows.push(row)
    else buckets.set(key, { value: null, rows: [row] })
  }
  for (const bucket of buckets.values()) {
    if (aggregate === 'last') bucket.value = readValue(bucket.rows[bucket.rows.length - 1], fields.value)
    else {
      const values = bucket.rows.map((r) => readValue(r, fields.value)).filter((v): v is number => v !== null)
      bucket.value = COMBINE[aggregate](values, bucket.rows.length)
    }
  }
  return buckets
}

/** 數值範圍；沒有數值時是 null，全部一樣時往兩邊各擴一成（不然色階會退化成一個點） */
export function heatmapExtent(values: Iterable<number | null>): [number, number] | null {
  const [min, max] = d3.extent([...values].filter((v): v is number => v !== null))
  if (min === undefined || max === undefined) return null
  if (min !== max) return [min, max]
  // 🔧 負數乘 0.9 反而變大，最小、最大會顛倒
  const pad = Math.abs(min) * 0.1
  return pad ? [min - pad, max + pad] : [0, 1]
}

export interface HeatmapScaleOptions {
  domain: [number, number]
  /** d3 的 interpolate* 名稱；不認得時用 interpolateRdYlGn */
  scheme: string
  /** 自訂顏色，至少兩個才有效；優先於 scheme */
  range: readonly string[] | null | undefined
  reverse: boolean
}

/** 色階：超出範圍的數值用兩端的顏色 */
export function heatmapColorScale({ domain: [min, max], scheme, range, reverse }: HeatmapScaleOptions): { color: (value: d3.NumberValue) => string; stops: { offset: number; color: string }[] } {
  if (range && range.length >= 2) {
    const colors = reverse ? [...range].reverse() : [...range]
    const last = colors.length - 1
    // 各色的位置直接算：用 d3.range 累加時，浮點誤差可能多出一個點，最後一個顏色就用不到
    const scale = d3
      .scaleLinear<string>()
      .domain(colors.map((_c, i) => min + ((max - min) * i) / last))
      .range(colors)
      .clamp(true)
    return { color: scale, stops: colors.map((color, i) => ({ offset: (i / last) * 100, color })) }
  }
  const candidate = (d3 as unknown as Record<string, unknown>)[scheme]
  const interpolator = scheme.startsWith('interpolate') && typeof candidate === 'function' ? (candidate as (t: number) => string) : d3.interpolateRdYlGn
  const color = d3
    .scaleSequential(interpolator)
    .domain(reverse ? [max, min] : [min, max])
    .clamp(true)
  // 20 段漸層就看不出接縫
  return { color, stops: d3.range(21).map((i) => ({ offset: i * 5, color: color(min + ((max - min) * i) / 20) })) }
}
