/**
 * 寬度可變長條圖（variwide）計算
 *
 * 高度是比率（不良率、單位成本），寬度是量（產量、工時），面積 = 高 × 寬 就是實際影響（不良數、總成本）。
 * 只看比率會高估小量的項目，只看量又看不出效率；兩者放一起就知道該先處理哪個。
 */
import { maxOf, minOf } from './extent'

export type VariwideSort = 'none' | 'value-desc' | 'value-asc' | 'weight-desc' | 'area-desc'

export interface VariwideBar {
  /** 原始資料位置 */
  index: number
  key: string
  value: number
  weight: number
  /** 寬度起訖（累計寬度佔比，0–1） */
  x0: number
  x1: number
  /** 寬度佔比 */
  weightShare: number
  /** 面積（value × weight） */
  area: number
  /** 面積佔比（以面積絕對值合計） */
  areaShare: number
  datum: Record<string, unknown>
}

export interface VariwideLayout {
  bars: VariwideBar[]
  totalWeight: number
  totalArea: number
  /** 加權平均（Σ value × weight ÷ Σ weight）；沒有寬度時為 null */
  weightedMean: number | null
}

export interface VariwideOptions {
  categoryField: string
  valueField: string
  weightField: string
  sort?: VariwideSort
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : NaN
}

/** 版面：略過數值不是數字、寬度不是正數的列 */
export function variwideLayout(data: readonly Record<string, unknown>[], opts: VariwideOptions): VariwideLayout {
  const items = data
    .map((d, index) => ({ index, key: String(d[opts.categoryField] ?? index), value: num(d[opts.valueField]), weight: num(d[opts.weightField]), datum: d }))
    .filter((d) => Number.isFinite(d.value) && Number.isFinite(d.weight) && d.weight > 0)
  const sort = opts.sort ?? 'none'
  if (sort === 'value-desc') items.sort((a, b) => b.value - a.value)
  else if (sort === 'value-asc') items.sort((a, b) => a.value - b.value)
  else if (sort === 'weight-desc') items.sort((a, b) => b.weight - a.weight)
  else if (sort === 'area-desc') items.sort((a, b) => Math.abs(b.value * b.weight) - Math.abs(a.value * a.weight))
  const totalWeight = items.reduce((s, d) => s + d.weight, 0)
  const totalArea = items.reduce((s, d) => s + d.value * d.weight, 0)
  const absArea = items.reduce((s, d) => s + Math.abs(d.value * d.weight), 0)
  let acc = 0
  const bars = items.map((d) => {
    const x0 = totalWeight > 0 ? acc / totalWeight : 0
    acc += d.weight
    const x1 = totalWeight > 0 ? acc / totalWeight : 0
    const area = d.value * d.weight
    return { ...d, x0, x1, weightShare: x1 - x0, area, areaShare: absArea > 0 ? Math.abs(area) / absArea : 0 }
  })
  return { bars, totalWeight, totalArea, weightedMean: totalWeight > 0 ? totalArea / totalWeight : null }
}

/** 數值軸範圍：一定包含 0 與參考線；全部相同時給一點空間 */
export function variwideDomain(bars: readonly VariwideBar[], extra: ReadonlyArray<number | null | undefined> = []): [number, number] {
  const vals = [0, ...bars.map((b) => b.value), ...extra.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))]
  const lo = minOf(vals)
  const hi = maxOf(vals)
  if (lo === hi) return [lo, lo + 1]
  return [lo, hi]
}

/** 面積最大（影響最大）的長條 */
export function largestArea(bars: readonly VariwideBar[]): VariwideBar | null {
  let best: VariwideBar | null = null
  for (const b of bars) if (!best || Math.abs(b.area) > Math.abs(best.area)) best = b
  return best
}

export interface VariwideExcess {
  bar: VariwideBar
  /** 降到參考值可減少的面積：(value − reference) × weight */
  excess: number
  /** 佔目前總面積的比例 */
  share: number
}

/** 超過參考值的長條，依可減少的面積由大到小 */
export function variwideExcess(layout: VariwideLayout, reference: number): VariwideExcess[] {
  return layout.bars
    .filter((bar) => bar.value > reference)
    .map((bar) => {
      const excess = (bar.value - reference) * bar.weight
      return { bar, excess, share: layout.totalArea > 0 ? excess / layout.totalArea : 0 }
    })
    .sort((a, b) => b.excess - a.excess)
}

export interface VariwideImprovement {
  /** 減少的面積 */
  reduction: number
  /** 佔原本總面積的比例 */
  reductionShare: number
  totalArea: number
  weightedMean: number | null
}

/** 試算：keys 裡超過參考值的長條都降到參考值後的總面積與加權平均（量不變；沒超過的不受影響） */
export function variwideImprove(layout: VariwideLayout, reference: number, keys: readonly string[]): VariwideImprovement {
  const set = new Set(keys)
  const reduction = variwideExcess(layout, reference).reduce((s, e) => s + (set.has(e.bar.key) ? e.excess : 0), 0)
  const totalArea = layout.totalArea - reduction
  return {
    reduction,
    reductionShare: layout.totalArea > 0 ? reduction / layout.totalArea : 0,
    totalArea,
    weightedMean: layout.totalWeight > 0 ? totalArea / layout.totalWeight : null,
  }
}
