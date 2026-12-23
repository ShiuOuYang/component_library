/**
 * 圖層資料的 Y 範圍，以及沒有指定範圍時 Y 軸要從哪裡到哪裡
 *
 * DualAxisComboChart、FacetedChart、GridFacetChart 共用。原本各算各的：
 * 只有 GridFacetChart 顧到負值，其他兩種把負的長條整根切掉；對數軸三種都從 0 開始（log 0 是負無限大），整張圖是空的。
 */
import { toRaw } from 'vue'
import * as d3 from 'd3'
import type { ChartDatum, ChartLayer, ContinuousScaleType, YDomain } from '../types/chart.types'

/**
 * 取出圖層資料的原始陣列（不經 Vue Proxy）。
 *
 * ✅ 呼叫端若把 10 萬筆資料放進 ref()，每讀一個欄位都會經過 Proxy 並登記依賴：
 *    逐筆掃描的計算（範圍、最大值、過濾）慢上數倍，記憶體也跟著暴增。
 *    這裡先讀一次 length（陣列長度改變時仍會觸發重算，例如 push），再取原始陣列來掃。
 */
export function layerData<T>(layer: { data?: T[] }): T[] {
  const data = layer.data
  if (!data) return []
  void data.length
  return toRaw(data)
}

/** 空值不能當成 0：Number(null) 是 0，缺值會把範圍拉到 0 */
export const toNumber = (v: unknown): number => (v === null || v === undefined || v === '' ? NaN : Number(v))

/**
 * 堆疊長條的一段從哪裡開始：正的往上疊、負的往下疊（與 d3.stackOffsetDiverging 相同）
 */
export function stackStart(row: ChartDatum, keys: readonly string[], seriesKey: string): number {
  const down = toNumber(row[seriesKey]) < 0
  let from = 0
  for (const key of keys) {
    if (key === seriesKey) break
    const v = toNumber(row[key])
    if (down ? v < 0 : v > 0) from += v
  }
  return from
}

/**
 * 一組圖層的最低與最高的值；沒有任何數值時為 null
 * @param positive 只看正值（對數軸）
 */
export function layersYExtent<T extends ChartDatum>(layers: readonly ChartLayer<T>[], positive = false): [number, number] | null {
  let min = Infinity
  let max = -Infinity
  const add = (v: number) => {
    if (!Number.isFinite(v) || (positive && v <= 0)) return
    if (v < min) min = v
    if (v > max) max = v
  }
  for (const layer of layers) {
    const { yValue } = layer
    if (layer.type === 'stacked-bar') {
      for (const d of layerData(layer)) {
        let up = 0
        let down = 0
        for (const key of layer.stackKeys ?? []) {
          const v = toNumber(d[key])
          if (v > 0) up += v
          else if (v < 0) down += v
        }
        add(up)
        add(down)
      }
    } else if (yValue) {
      for (const d of layerData(layer)) add(toNumber(yValue(d)))
    }
  }
  return min <= max ? [min, max] : null
}

/** 一組圖層的數值是不是都是整數（件數、次數）；空值略過 */
export function layersWhole<T extends ChartDatum>(layers: readonly ChartLayer<T>[]): boolean {
  const whole = (v: unknown) => {
    const n = toNumber(v)
    return !Number.isFinite(n) || Number.isInteger(n)
  }
  return layers.every((layer) => {
    const { yValue } = layer
    if (layer.type === 'stacked-bar') return layerData(layer).every((d) => (layer.stackKeys ?? []).every((key) => whole(d[key])))
    return !yValue || layerData(layer).every((d) => whole(yValue(d)))
  })
}

/**
 * 包含 0 的範圍，只在遠離 0 的那一側留 10%。
 *
 * 🔧 原本寫成 [0, max * 1.1]：
 *   - 有負值（差異量、損益）時，負的柱子整根被裁掉
 *   - 全部是負值時 max * 1.1 比 0 還小，軸變成倒過來的 [0, -5.5]
 *   - 全部是 0 時範圍是 [0, 0]，線畫在圖的正中間
 */
export function zeroBasedDomain(values: number[]): YDomain | undefined {
  const finite = values.filter((v) => Number.isFinite(v))
  if (finite.length === 0) return undefined
  const lo = Math.min(0, d3.min(finite) as number)
  const hi = Math.max(0, d3.max(finite) as number)
  if (lo === hi) return [0, 1]
  const pad = (hi - lo) * 0.1
  return [lo < 0 ? lo - pad : 0, hi > 0 ? hi + pad : 0]
}

/** 沒有指定時的 Y 範圍；沒有資料時為 undefined */
export function autoYDomain(layers: readonly ChartLayer[], scaleType: ContinuousScaleType = 'linear'): YDomain | undefined {
  const extent = layersYExtent(layers, scaleType === 'log')
  if (!extent) return undefined
  const [min, max] = extent
  // 對數軸沒有 0：上下各留一點，最小的長條才看得到；只有一個值時上下各一倍
  if (scaleType === 'log') {
    const pad = max > min ? (max / min) ** 0.05 : 2
    return [min / pad, max * pad]
  }
  // 時間軸不能從 1970 年開始
  if (scaleType === 'time') {
    const pad = (max - min) * 0.05 || 1
    return [min - pad, max + pad]
  }
  return zeroBasedDomain(extent)
}

/**
 * 把軸上的數值換成「畫面上等距」的數值，再換回來
 * @description 縮放與平移在這個空間算。對數軸直接拿數值加減的話，游標底下的點會跑掉，往下拖還會變成負的
 */
export function axisSpace(scaleType: string | undefined): { to: (v: number) => number; from: (v: number) => number } {
  switch (scaleType) {
    case 'log':
      return { to: Math.log10, from: (v) => 10 ** v }
    case 'sqrt':
      return { to: (v) => Math.sign(v) * Math.sqrt(Math.abs(v)), from: (v) => Math.sign(v) * v * v }
    case 'symlog':
      return { to: (v) => Math.sign(v) * Math.log1p(Math.abs(v)), from: (v) => Math.sign(v) * Math.expm1(Math.abs(v)) }
    default:
      return { to: (v) => v, from: (v) => v }
  }
}
