/**
 * 直方圖的分組（bin）計算。
 *
 * 組寬規則（n 是資料筆數）：
 * - fd（Freedman–Diaconis，預設）：2 × IQR × n^(−1/3)，對離群值不敏感；IQR 為 0 時退回 sturges
 * - sturges：組數 = ⌈log₂ n⌉ + 1，適合接近常態、筆數不多的資料
 * - scott：3.49 × 標準差 × n^(−1/3)
 * 算出來的組寬會取成好讀的數（1、2、2.5、5 × 10ⁿ），組界從組寬的整數倍開始。
 * 多組資料共用同一組 bins，才能疊在一起比較。
 */
import { boxStats, kernelDensity, silvermanBandwidth, type BoxStats } from './boxPlot'
import { maxOf, minOf } from './extent'

export type BinMethod = 'fd' | 'sturges' | 'scott'
export type HistogramNormalize = 'count' | 'percent' | 'density'

export interface HistogramSeries {
  name: string
  values: number[]
  /** 顏色（任何 CSS 顏色）；不給時依序用類別色 */
  color?: string
}

export interface HistogramBucket {
  x0: number
  x1: number
  /** 每組資料落在這一格的筆數（依 series 順序） */
  counts: number[]
}

export interface HistogramOptions {
  method?: BinMethod
  /** 直接指定組寬（優先於 count 與 method） */
  width?: number
  /** 直接指定大約的組數（會取成好讀的組寬） */
  count?: number
  /** 只看這個範圍內的資料 [min, max]；範圍外的筆數另外回報 */
  range?: [number, number]
  /** 組數上限（避免組寬太小時產生上萬個 bin） */
  maxBins?: number
}

export interface HistogramResult {
  bins: HistogramBucket[]
  width: number
  /** 每組資料的有效筆數（有限數值、在範圍內） */
  totals: number[]
  /** 每組資料在 range 外的筆數 */
  outside: number[]
}

const finite = (xs: number[]) => xs.filter((v) => Number.isFinite(v))

/** 取成好讀的組寬：1、2、2.5、5 × 10ⁿ 中不小於 w 的最小者 */
export function niceBinWidth(w: number): number {
  if (!(w > 0) || !Number.isFinite(w)) return 1
  const p = 10 ** Math.floor(Math.log10(w))
  // w 一定小於 10p，所以一定找得到
  return [1, 2, 2.5, 5].map((m) => m * p).find((v) => v >= w * (1 - 1e-9)) ?? 10 * p
}

/** 依規則算原始組寬（還沒取整） */
export function rawBinWidth(values: number[], method: BinMethod = 'fd'): number {
  const xs = finite(values).sort((a, b) => a - b)
  const n = xs.length
  if (n < 2) return 1
  const span = xs[n - 1] - xs[0]
  if (span === 0) return 1
  const stats = boxStats(xs)!
  const sturges = span / (Math.ceil(Math.log2(n)) + 1)
  if (method === 'sturges') return sturges
  if (method === 'scott') return stats.sd > 0 ? 3.49 * stats.sd * Math.cbrt(1 / n) : sturges
  return stats.iqr > 0 ? 2 * stats.iqr * Math.cbrt(1 / n) : sturges
}

export function histogramBins(series: HistogramSeries[], o: HistogramOptions = {}): HistogramResult {
  const maxBins = o.maxBins ?? 200
  const inRange = (v: number) => !o.range || (v >= o.range[0] && v <= o.range[1])
  const cleaned = series.map((s) => finite(s.values))
  const used = cleaned.map((xs) => xs.filter(inRange))
  const all = used.flat()
  const outside = cleaned.map((xs, i) => xs.length - used[i].length)
  if (!all.length) return { bins: [], width: o.width ?? 1, totals: used.map(() => 0), outside }
  let lo = o.range ? o.range[0] : minOf(all)
  let hi = o.range ? o.range[1] : maxOf(all)
  if (hi === lo) {
    lo -= 0.5
    hi += 0.5
  }
  let width: number
  if (o.width && o.width > 0) width = o.width
  else if (o.count && o.count > 0) width = niceBinWidth((hi - lo) / o.count)
  else width = niceBinWidth(rawBinWidth(all, o.method))
  // 組數太多時放寬
  while ((hi - lo) / width > maxBins) width = niceBinWidth(width * 1.5)
  const start = Math.floor(lo / width + 1e-9) * width
  // 最後一格含上界（最大值剛好落在組界上時歸到最後一格，不多開一格）
  const k = Math.max(1, Math.ceil((hi - start) / width - 1e-9))
  const bins: HistogramBucket[] = Array.from({ length: k }, (_, i) => ({ x0: start + i * width, x1: start + (i + 1) * width, counts: series.map(() => 0) }))
  used.forEach((xs, si) => {
    for (const v of xs) {
      const i = Math.min(k - 1, Math.max(0, Math.floor((v - start) / width + 1e-9)))
      bins[i].counts[si]++
    }
  })
  return { bins, width, totals: used.map((xs) => xs.length), outside }
}

/** 一格的高度：筆數、占該組百分比、或密度（使面積總和為 1） */
export function binHeight(count: number, total: number, width: number, mode: HistogramNormalize): number {
  if (mode === 'count') return count
  if (!total) return 0
  if (mode === 'percent') return (count / total) * 100
  return count / (total * width)
}

export interface HistogramStats extends BoxStats {
  name: string
}

export function histogramStats(series: HistogramSeries[]): (HistogramStats | null)[] {
  return series.map((s) => {
    const st = boxStats(finite(s.values).sort((a, b) => a - b))
    return st ? { ...st, name: s.name } : null
  })
}

/**
 * 核密度曲線，換算成和直方圖同一個 y 軸：
 * count → 密度 × n × 組寬；percent → 密度 × 組寬 × 100；density → 原值
 */
export function densityCurve(values: number[], width: number, mode: HistogramNormalize, points = 80): { x: number; y: number }[] {
  const xs = finite(values).sort((a, b) => a - b)
  const st = boxStats(xs)
  if (!st) return []
  const k = mode === 'count' ? xs.length * width : mode === 'percent' ? width * 100 : 1
  return kernelDensity(xs, silvermanBandwidth(st), points).map((p) => ({ x: p.value, y: p.density * k }))
}
