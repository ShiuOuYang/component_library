/**
 * Bland–Altman 一致性分析
 *
 * 比較兩種量測方法（或兩台量具、兩位檢驗員）量同一批樣品的結果：
 * 橫軸是兩者平均、縱軸是兩者差值（A − B）。
 * - 偏差（bias）：差值的平均，代表系統性的高估或低估
 * - 一致性界限（limits of agreement）：偏差 ± 1.96 × 差值標準差，95% 的差值會落在裡面
 * - 比例偏差：差值隨量測大小變化（差值對平均的迴歸斜率顯著不為 0）
 */
import { normalQuantile, tCritical } from './forestPlot'

export type BlandAltmanMode = 'absolute' | 'percent'
export type BlandAltmanStatus = 'inside' | 'above' | 'below'

export interface BlandAltmanPoint {
  index: number
  label: string
  a: number
  b: number
  /** (a + b) / 2 */
  mean: number
  /** a − b；percent 模式為 (a − b) / 平均 × 100 */
  diff: number
  datum: Record<string, unknown>
}

export interface BlandAltmanStats {
  n: number
  bias: number
  sd: number
  /** 一致性界限 */
  lower: number
  upper: number
  /** 偏差與兩條界限各自的信賴區間 */
  biasCI: [number, number]
  lowerCI: [number, number]
  upperCI: [number, number]
  /** 差值對平均的迴歸 */
  slope: number
  intercept: number
  /** 斜率顯著不為 0（比例偏差） */
  proportional: boolean
  /** 偏差的信賴區間不含 0（系統性偏差） */
  biased: boolean
}

export interface BlandAltmanOptions {
  aField: string
  bField: string
  labelField?: string
  mode?: BlandAltmanMode
}

const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN)

/** 整理成點；任一邊不是數字的列略過，percent 模式下平均為 0 的列略過 */
export function blandAltmanPoints(data: readonly Record<string, unknown>[], opts: BlandAltmanOptions): BlandAltmanPoint[] {
  const mode = opts.mode ?? 'absolute'
  const out: BlandAltmanPoint[] = []
  data.forEach((d, index) => {
    if (!d || typeof d !== 'object') return
    const a = num(d[opts.aField])
    const b = num(d[opts.bField])
    if (!Number.isFinite(a) || !Number.isFinite(b)) return
    const mean = (a + b) / 2
    if (mode === 'percent' && mean === 0) return
    const raw = a - b
    const label = opts.labelField && d[opts.labelField] != null ? String(d[opts.labelField]) : String(index + 1)
    out.push({ index, label, a, b, mean, diff: mode === 'percent' ? (raw / mean) * 100 : raw, datum: d })
  })
  return out
}

/**
 * 偏差、一致性界限與信賴區間（少於 2 點時回 null）
 * - 界限的信賴區間用 Bland & Altman（1986）的近似：SE = sd × √(3 / n)
 */
export function blandAltmanStats(points: readonly BlandAltmanPoint[], confidence = 0.95): BlandAltmanStats | null {
  const n = points.length
  if (n < 2) return null
  const diffs = points.map((p) => p.diff)
  const bias = diffs.reduce((s, v) => s + v, 0) / n
  const sd = Math.sqrt(diffs.reduce((s, v) => s + (v - bias) ** 2, 0) / (n - 1))
  const z = normalQuantile(1 - (1 - confidence) / 2)
  const t = tCritical(n - 1, confidence)
  const lower = bias - z * sd
  const upper = bias + z * sd
  const seBias = sd / Math.sqrt(n)
  const seLoa = sd * Math.sqrt(3 / n)
  // 差值對平均的最小平方迴歸
  const mx = points.reduce((s, p) => s + p.mean, 0) / n
  let sxx = 0
  let sxy = 0
  for (const p of points) {
    sxx += (p.mean - mx) ** 2
    sxy += (p.mean - mx) * (p.diff - bias)
  }
  const slope = sxx > 0 ? sxy / sxx : 0
  const intercept = bias - slope * mx
  let proportional = false
  if (n > 2 && sxx > 0) {
    const sse = points.reduce((s, p) => s + (p.diff - (intercept + slope * p.mean)) ** 2, 0)
    const seSlope = Math.sqrt(sse / (n - 2) / sxx)
    proportional = seSlope > 0 ? Math.abs(slope / seSlope) > tCritical(n - 2, confidence) : slope !== 0
  }
  const biasCI: [number, number] = [bias - t * seBias, bias + t * seBias]
  return {
    n,
    bias,
    sd,
    lower,
    upper,
    biasCI,
    lowerCI: [lower - t * seLoa, lower + t * seLoa],
    upperCI: [upper - t * seLoa, upper + t * seLoa],
    slope,
    intercept,
    proportional,
    biased: biasCI[0] > 0 || biasCI[1] < 0,
  }
}

/** 點在界限內、上方或下方 */
export function blandAltmanStatus(p: BlandAltmanPoint, s: BlandAltmanStats | null): BlandAltmanStatus {
  if (!s) return 'inside'
  return p.diff > s.upper ? 'above' : p.diff < s.lower ? 'below' : 'inside'
}

/** 差值落在 ±limit（可接受誤差）以內的比例；沒有點時為 null */
export function withinLimit(points: readonly BlandAltmanPoint[], limit: number): number | null {
  if (!points.length || !(limit >= 0)) return null
  // 🔧 浮點誤差：12.3 − 12.0 = 0.3000000000000007 也算在 0.3 以內
  const tol = limit + 1e-9 * Math.max(1, limit)
  return points.filter((p) => Math.abs(p.diff) <= tol).length / points.length
}
