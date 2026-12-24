/**
 * 相關矩陣（CorrelationMatrix）的統計
 *
 *   - Pearson：線性相關；Spearman：等級相關（先換成排名，同分取平均排名），對離群值與非線性的單調關係較穩
 *   - 成對完整：每一對參數只用兩個值都有的資料（缺值不會讓整筆被丟掉）
 *   - p 值：t = r √((n − 2) / (1 − r²))，自由度 n − 2 的雙尾機率（不完全 Beta 函數）
 *   - 聚類排序：距離 1 − |r|、平均連結的階層式聚類，相關的參數會排在一起
 */

import { logGamma } from './gamma'

export type CorrelationMethod = 'pearson' | 'spearman'

export const toNum = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

/** 排名（1 起算），同分取平均排名 */
export function ranks(values: number[]): number[] {
  const idx = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0])
  const out = new Array<number>(values.length)
  let i = 0
  while (i < idx.length) {
    let j = i
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++
    const r = (i + j) / 2 + 1
    for (let k = i; k <= j; k++) out[idx[k][1]] = r
    i = j + 1
  }
  return out
}

/** Pearson 相關係數；少於 2 筆或其中一邊沒有變異時為 null */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length)
  if (n < 2) return null
  let mx = 0
  let my = 0
  for (let i = 0; i < n; i++) {
    mx += xs[i]
    my += ys[i]
  }
  mx /= n
  my /= n
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx
    const dy = ys[i] - my
    sxy += dx * dy
    sxx += dx * dx
    syy += dy * dy
  }
  if (sxx === 0 || syy === 0) return null
  return Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)))
}

// ---- p 值：不完全 Beta 函數（Numerical Recipes 的連分數） ----
function betacf(a: number, b: number, x: number): number {
  const EPS = 3e-14
  const FPMIN = 1e-300
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < FPMIN) d = FPMIN
  d = 1 / d
  let h = d
  for (let m = 1; m <= 200; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < EPS) break
  }
  return h
}
/** 正規化不完全 Beta 函數 I_x(a, b) */
export function incompleteBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b
}

/** 相關係數 r（n 筆）是否為 0 的雙尾 p 值 */
export function correlationPValue(r: number, n: number): number | null {
  if (n < 3) return null
  if (Math.abs(r) >= 1) return 0
  const df = n - 2
  const t2 = (r * r * df) / (1 - r * r)
  return incompleteBeta(df / (df + t2), df / 2, 0.5)
}

export interface CorrelationCell {
  r: number | null
  n: number
  p: number | null
}

/** 有值的列號，依值由小到大 */
const sortedRows = (col: readonly number[]): number[] => [...col.keys()].filter((i) => !Number.isNaN(col[i])).sort((a, b) => col[a] - col[b])

/** 另一欄也有值的那些列，在這一欄的排名（1 起算，同分取平均）；用列號查 */
function ranksWithin(col: readonly number[], order: readonly number[], other: readonly number[]): number[] {
  const rows = order.filter((i) => !Number.isNaN(other[i]))
  const out = new Array<number>(col.length)
  for (let i = 0; i < rows.length; ) {
    let j = i
    while (j + 1 < rows.length && col[rows[j + 1]] === col[rows[i]]) j++
    for (let k = i; k <= j; k++) out[rows[k]] = (i + j) / 2 + 1
    i = j + 1
  }
  return out
}

/**
 * 相關矩陣（成對完整）
 *
 * ✅ 每個值只讀一次、每一欄只排序一次，左下與右上是同一個值也只算一次：
 * 兩萬筆 × 二十欄時，原本每比一對欄位都要重看一遍資料，Spearman 還要重新排序兩次
 */
export function correlationMatrix(rows: Record<string, unknown>[], keys: string[], method: CorrelationMethod = 'pearson'): CorrelationCell[][] {
  const n = rows.length
  /** 沒有值的是 NaN */
  const cols = keys.map(() => new Array<number>(n))
  for (let k = 0; k < n; k++) {
    const row = rows[k]
    keys.forEach((key, i) => (cols[i][k] = toNum(row[key]) ?? NaN))
  }
  const orders = method === 'spearman' ? cols.map(sortedRows) : null
  const cellOf = (i: number, j: number): CorrelationCell => {
    const [a, b] = [cols[i], cols[j]]
    const [x, y] = orders && i !== j ? [ranksWithin(a, orders[i], b), ranksWithin(b, orders[j], a)] : [a, b]
    const xs: number[] = []
    const ys: number[] = []
    for (let k = 0; k < n; k++) {
      if (Number.isNaN(a[k]) || Number.isNaN(b[k])) continue
      xs.push(x[k])
      ys.push(y[k])
    }
    if (i === j) return { r: xs.length >= 2 ? 1 : null, n: xs.length, p: xs.length >= 2 ? 0 : null }
    const r = pearson(xs, ys)
    return { r, n: xs.length, p: r === null ? null : correlationPValue(r, xs.length) }
  }
  const out = keys.map(() => new Array<CorrelationCell>(keys.length))
  for (let i = 0; i < keys.length; i++)
    for (let j = i; j < keys.length; j++) {
      out[i][j] = cellOf(i, j)
      if (i !== j) out[j][i] = { ...out[i][j] }
    }
  return out
}

export interface CorrelationPair {
  /** 在 matrix 中的位置；有 focus 時 i 是 focus、j 是另一個 */
  i: number
  j: number
  r: number
  n: number
  p: number | null
}

/**
 * 相關性由強到弱的配對（依 |r|；不含自己、每一對只列一次）。
 * @param options.focus 只列與這個索引有關的配對
 * @param options.alpha 只列 p < alpha 的配對（0 或不給時全部列出）
 */
export function correlationPairs(matrix: readonly (readonly CorrelationCell[])[], options: { focus?: number | null; alpha?: number } = {}): CorrelationPair[] {
  const { focus = null, alpha = 0 } = options
  const out: CorrelationPair[] = []
  const push = (i: number, j: number) => {
    const c = matrix[i]?.[j]
    if (!c || c.r === null) return
    if (alpha > 0 && (c.p === null || c.p >= alpha)) return
    out.push({ i, j, r: c.r, n: c.n, p: c.p })
  }
  matrix.forEach((_, i) => {
    if (focus !== null) {
      if (i !== focus) push(focus, i)
      return
    }
    for (let j = 0; j < i; j++) push(i, j)
  })
  return out.sort((a, b) => Math.abs(b.r) - Math.abs(a.r) || a.i - b.i || a.j - b.j)
}

/**
 * 聚類排序：距離 1 − |r|（沒有 r 時視為 1），平均連結，回傳排序後的索引。
 * 參數數量通常不超過幾十個，O(k³) 就夠了。
 */
export function clusterOrder(matrix: CorrelationCell[][]): number[] {
  const k = matrix.length
  const dist = (i: number, j: number) => {
    const r = matrix[i][j].r
    return r === null ? 1 : 1 - Math.abs(r)
  }
  let clusters: number[][] = Array.from({ length: k }, (_, i) => [i])
  while (clusters.length > 1) {
    let best = Infinity
    let bi = 0
    let bj = 1
    for (let a = 0; a < clusters.length; a++)
      for (let b = a + 1; b < clusters.length; b++) {
        let sum = 0
        for (const i of clusters[a]) for (const j of clusters[b]) sum += dist(i, j)
        const d = sum / (clusters[a].length * clusters[b].length)
        if (d < best) {
          best = d
          bi = a
          bj = b
        }
      }
    const merged = [...clusters[bi], ...clusters[bj]]
    clusters = clusters.filter((_, idx) => idx !== bi && idx !== bj)
    clusters.splice(bi, 0, merged)
  }
  return clusters[0] ?? []
}
