/**
 * 信賴區間圖（forest / interval plot）計算
 *
 * 每組一列：平均值與信賴區間，跟目標比較。區間整段在目標之上（或之下）才算「顯著」不同，
 * 區間跨過目標表示目前的樣本看不出差異。可直接給平均與上下限，或給每組的原始樣本由這裡算。
 */
import { maxOf, minOf } from './extent'

export type ForestStatus = 'above' | 'below' | 'overlap' | 'none'
export type ForestSort = 'none' | 'mean' | 'width' | 'status'

export interface ForestRow {
  index: number
  key: string
  mean: number
  lower: number
  upper: number
  /** 樣本數；不知道時為 null */
  n: number | null
  /** 跟目標比：區間整段高於 / 低於 / 跨過目標；沒有目標時為 none */
  status: ForestStatus
  datum: Record<string, unknown>
}

export interface ForestOptions {
  labelField: string
  valueField: string
  lowerField: string
  upperField: string
  /** 每組原始樣本的欄位（數字陣列）；有給時平均與上下限由樣本算 */
  samplesField?: string
  nField?: string
  /** 信賴水準（0～1），預設 0.95 */
  confidence?: number
  reference?: number | null
  sort?: ForestSort
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : NaN
}

/** 標準常態分配的反函數（Acklam 近似，誤差約 1e-9） */
export function normalQuantile(p: number): number {
  if (!(p > 0 && p < 1)) return p <= 0 ? -Infinity : Infinity
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const lo = 0.02425
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  if (p > 1 - lo) return -normalQuantile(1 - p)
  const q = p - 0.5
  const r = q * q
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}

/**
 * 雙尾 t 臨界值（自由度 df、信賴水準 confidence）
 * df = 1、2 用精確公式，其餘用 Cornish-Fisher 展開（df ≥ 3 時誤差小於 0.1%）
 */
export function tCritical(df: number, confidence = 0.95): number {
  const p = 1 - (1 - Math.min(0.9999, Math.max(0.5, confidence))) / 2
  if (!(df >= 1)) return NaN
  if (df === 1) return Math.tan(Math.PI * (p - 0.5))
  if (df === 2) return (2 * p - 1) / Math.sqrt(2 * p * (1 - p))
  const z = normalQuantile(p)
  const z2 = z * z
  const g1 = (z2 * z + z) / 4
  const g2 = (5 * z2 * z2 * z + 16 * z2 * z + 3 * z) / 96
  const g3 = (3 * z2 * z2 * z2 * z + 19 * z2 * z2 * z + 17 * z2 * z - 15 * z) / 384
  const g4 = (79 * z2 ** 4 * z + 776 * z2 ** 3 * z + 1482 * z2 * z2 * z - 1920 * z2 * z - 945 * z) / 92160
  return z + g1 / df + g2 / df ** 2 + g3 / df ** 3 + g4 / df ** 4
}

/** 由樣本算平均與信賴區間；少於 2 筆時回 null */
export function sampleInterval(values: readonly unknown[], confidence = 0.95): { mean: number; lower: number; upper: number; n: number; sd: number } | null {
  const xs = values.map(num).filter((v) => Number.isFinite(v))
  const n = xs.length
  if (n < 2) return null
  const mean = xs.reduce((s, v) => s + v, 0) / n
  const sd = Math.sqrt(xs.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1))
  const half = tCritical(n - 1, confidence) * (sd / Math.sqrt(n))
  return { mean, lower: mean - half, upper: mean + half, n, sd }
}

/** 跟目標比較 */
export function forestStatus(lower: number, upper: number, reference: number | null | undefined): ForestStatus {
  if (reference === null || reference === undefined || !Number.isFinite(reference)) return 'none'
  if (lower > reference) return 'above'
  if (upper < reference) return 'below'
  return 'overlap'
}

const STATUS_RANK: Record<ForestStatus, number> = { above: 0, below: 1, overlap: 2, none: 3 }

/** 整理成列：略過算不出區間的組；上下限顛倒時自動對調 */
export function forestRows(data: readonly Record<string, unknown>[], opts: ForestOptions): ForestRow[] {
  const conf = opts.confidence ?? 0.95
  const out: ForestRow[] = []
  data.forEach((d, i) => {
    if (!d || typeof d !== 'object') return
    const key = String(d[opts.labelField] ?? i)
    let mean: number
    let lower: number
    let upper: number
    let n: number | null = null
    const samples = opts.samplesField ? d[opts.samplesField] : undefined
    if (opts.samplesField && Array.isArray(samples)) {
      const s = sampleInterval(samples, conf)
      if (!s) return
      ;({ mean, lower, upper, n } = s)
    } else {
      mean = num(d[opts.valueField])
      lower = num(d[opts.lowerField])
      upper = num(d[opts.upperField])
      if (![mean, lower, upper].every(Number.isFinite)) return
      if (lower > upper) [lower, upper] = [upper, lower]
      const nv = opts.nField ? num(d[opts.nField]) : NaN
      n = Number.isFinite(nv) ? nv : null
    }
    out.push({ index: i, key, mean, lower, upper, n, status: forestStatus(lower, upper, opts.reference), datum: d })
  })
  const sort = opts.sort ?? 'none'
  if (sort === 'mean') out.sort((a, b) => b.mean - a.mean)
  else if (sort === 'width') out.sort((a, b) => b.upper - b.lower - (a.upper - a.lower))
  else if (sort === 'status') out.sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || b.mean - a.mean)
  return out
}

/** 數值軸範圍（含目標、可接受範圍）；上下各留 5% */
export function forestDomain(rows: readonly ForestRow[], extra: ReadonlyArray<number | null | undefined> = []): [number, number] {
  const vals = rows.flatMap((r) => [r.lower, r.upper]).concat(extra.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)))
  if (!vals.length) return [0, 1]
  const lo = minOf(vals)
  const hi = maxOf(vals)
  if (lo === hi) return lo === 0 ? [-1, 1] : [lo - Math.abs(lo) * 0.1, hi + Math.abs(hi) * 0.1]
  const pad = (hi - lo) * 0.05
  return [lo - pad, hi + pad]
}

/** 各狀態的組數 */
export function forestCounts(rows: readonly ForestRow[]): Record<ForestStatus, number> {
  const c: Record<ForestStatus, number> = { above: 0, below: 0, overlap: 0, none: 0 }
  for (const r of rows) c[r.status]++
  return c
}

/** 標準誤：由信賴區間的半寬反推；樣本數未知時以常態分配處理 */
function standardError(r: ForestRow, confidence: number): number {
  const half = (r.upper - r.lower) / 2
  return half / (r.n !== null && r.n >= 2 ? tCritical(r.n - 1, confidence) : zCritical(confidence))
}

const zCritical = (confidence: number) => normalQuantile(1 - (1 - Math.min(0.9999, Math.max(0.5, confidence))) / 2)

export interface ForestDiff {
  key: string
  /** 與基準組的平均差（row − base） */
  diff: number
  lower: number
  upper: number
  /** 區間不含 0 */
  significant: boolean
}

/**
 * 兩組平均差的信賴區間（Welch：不假設變異相同）。
 * 兩個區間重疊不代表沒有顯著差異，要看平均差本身的區間。
 */
export function forestDiff(row: ForestRow, base: ForestRow, confidence = 0.95): ForestDiff {
  const va = standardError(row, confidence) ** 2
  const vb = standardError(base, confidence) ** 2
  const v = va + vb
  let crit = zCritical(confidence)
  if (row.n !== null && base.n !== null && row.n >= 2 && base.n >= 2 && v > 0) {
    // 自由度取整數（無條件捨去），偏保守
    crit = tCritical(Math.max(1, Math.floor((v * v) / ((va * va) / (row.n - 1) + (vb * vb) / (base.n - 1)))), confidence)
  }
  const diff = row.mean - base.mean
  const half = crit * Math.sqrt(v)
  return { key: row.key, diff, lower: diff - half, upper: diff + half, significant: diff - half > 0 || diff + half < 0 }
}

/**
 * 假設目前的平均與標準差不變，要多少樣本區間才不再跨過目標。
 * 樣本數未知、平均剛好等於目標、或超過 maxN 時為 null。
 */
export function forestRequiredN(row: ForestRow, reference: number, confidence = 0.95, maxN = 100_000): number | null {
  if (row.n === null || row.n < 2) return null
  const d = Math.abs(row.mean - reference)
  const sd = standardError(row, confidence) * Math.sqrt(row.n)
  if (!(d > 0) || !(sd > 0)) return null
  let n = Math.max(2, Math.floor(((zCritical(confidence) * sd) / d) ** 2))
  if (n > maxN) return null
  while (tCritical(n - 1, confidence) * (sd / Math.sqrt(n)) >= d) n++
  return n
}
