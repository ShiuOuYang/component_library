/**
 * 經驗累積分布（ECDF）
 * - F(x) = 樣本中 ≤ x 的比例；畫成階梯線，不需要分組或假設分配
 * - 兩組比較用 Kolmogorov–Smirnov 雙樣本檢定：D = 兩條階梯線的最大垂直距離
 * - 信賴帶用 Dvoretzky–Kiefer–Wolfowitz 不等式：F(x) ± √(ln(2/α) / 2n)
 */

export interface EcdfGroup {
  key: string
  /** 由小到大排序的值 */
  values: number[]
  n: number
  rows: Record<string, unknown>[]
}

export interface EcdfOptions {
  valueField: string
  /** 分組欄位；空字串時全部一組 */
  groupField?: string
  /** 組的順序；沒列到的依出現順序接在後面 */
  groups?: readonly string[]
}

export interface KsResult {
  /** 最大垂直距離 */
  d: number
  /** 距離最大的位置 */
  at: number
  /** 兩組在該位置的累積比例 */
  fa: number
  fb: number
  /** 近似 p 值（漸近 Kolmogorov 分配） */
  p: number
}

const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN)

/** 依組整理並排序；非數字的列略過 */
export function ecdfGroups(data: readonly Record<string, unknown>[], opts: EcdfOptions): EcdfGroup[] {
  const map = new Map<string, { values: number[]; rows: Record<string, unknown>[] }>()
  const seen: string[] = []
  for (const d of data) {
    if (!d || typeof d !== 'object') continue
    const v = num(d[opts.valueField])
    if (!Number.isFinite(v)) continue
    const key = opts.groupField ? String(d[opts.groupField] ?? '') : ''
    let g = map.get(key)
    if (!g) {
      g = { values: [], rows: [] }
      map.set(key, g)
      seen.push(key)
    }
    g.values.push(v)
    g.rows.push(d)
  }
  const order = [...(opts.groups ?? []).filter((k) => map.has(k))]
  for (const k of seen) if (!order.includes(k)) order.push(k)
  return order.map((key) => {
    const g = map.get(key)!
    const values = [...g.values].sort((a, b) => a - b)
    return { key, values, n: values.length, rows: g.rows }
  })
}

/** 排序後的值中 ≤ x 的個數（二分搜尋） */
function countLe(sorted: readonly number[], x: number): number {
  let lo = 0
  let hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sorted[mid] <= x) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** F(x)：≤ x 的比例；空資料為 0 */
export function ecdfAt(sorted: readonly number[], x: number): number {
  return sorted.length ? countLe(sorted, x) / sorted.length : 0
}

/** 落在 lo～hi 之間（含兩端）的比例；空資料為 0 */
export function ecdfBetween(sorted: readonly number[], lo: number, hi: number): number {
  if (!sorted.length || lo > hi) return 0
  let below = countLe(sorted, lo)
  // lo 本身要算進去：退回到第一個等於 lo 的位置
  while (below > 0 && sorted[below - 1] === lo) below--
  return (countLe(sorted, hi) - below) / sorted.length
}

/** 最小的 x 使 F(x) ≥ p（p 在 0～1）；空資料為 NaN */
export function ecdfQuantile(sorted: readonly number[], p: number): number {
  const n = sorted.length
  if (!n) return NaN
  const k = Math.min(n, Math.max(1, Math.ceil(p * n - 1e-9)))
  return sorted[k - 1]
}

/** Kolmogorov 分配的右尾機率 Q(λ) = 2 Σ (−1)^(j−1) e^(−2j²λ²) */
export function kolmogorovQ(lambda: number): number {
  if (lambda < 1e-3) return 1
  let sum = 0
  let prev = 0
  for (let j = 1; j <= 100; j++) {
    const term = 2 * (j % 2 ? 1 : -1) * Math.exp(-2 * j * j * lambda * lambda)
    sum += term
    if (Math.abs(term) <= 1e-10 * Math.abs(sum) || Math.abs(term) <= 1e-12 * prev) return Math.min(1, Math.max(0, sum))
    prev = Math.abs(term)
  }
  // 沒收斂（λ 很小）時視為 1
  return 1
}

/** 雙樣本 KS 檢定；任一組少於 1 個值時為 null */
export function ksTwoSample(a: readonly number[], b: readonly number[]): KsResult | null {
  const na = a.length
  const nb = b.length
  if (!na || !nb) return null
  let i = 0
  let j = 0
  let d = 0
  let at = Math.min(a[0], b[0])
  let fa = 0
  let fb = 0
  while (i < na || j < nb) {
    const x = j >= nb || (i < na && a[i] <= b[j]) ? a[i] : b[j]
    while (i < na && a[i] <= x) i++
    while (j < nb && b[j] <= x) j++
    const diff = Math.abs(i / na - j / nb)
    if (diff > d + 1e-12) {
      d = diff
      at = x
      fa = i / na
      fb = j / nb
    }
  }
  const ne = (na * nb) / (na + nb)
  const sq = Math.sqrt(ne)
  const p = kolmogorovQ((sq + 0.12 + 0.11 / sq) * d)
  return { d, at, fa, fb, p }
}

/** DKW 信賴帶的半寬：√(ln(2/α) / 2n) */
export function dkwEpsilon(n: number, confidence = 0.95): number {
  if (n <= 0) return 1
  const alpha = Math.min(0.999, Math.max(1e-6, 1 - confidence))
  return Math.sqrt(Math.log(2 / alpha) / (2 * n))
}

/** 階梯線的轉折點：[[x0, F], …]，從 (min, 0) 開始，到 (max, 1) */
export function ecdfSteps(sorted: readonly number[]): [number, number][] {
  const n = sorted.length
  if (!n) return []
  const out: [number, number][] = []
  let k = 0
  while (k < n) {
    const x = sorted[k]
    while (k < n && sorted[k] === x) k++
    out.push([x, k / n])
  }
  return out
}
