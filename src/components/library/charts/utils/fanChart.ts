/**
 * 分位數帶狀圖（fan chart）計算
 *
 * 每期一組分布：中位數一條線，外面一層層的分位數帶（例如 P25–P75、P5–P95）。
 * 看得出製程分布隨時間變寬、變窄或偏移，也能把實際值疊上去看有沒有跑出預期範圍。
 */
import { maxOf, minOf } from './extent'

export interface FanBand {
  /** 這一層的分位數，例如 [5, 95] */
  p: [number, number]
  lo: number
  hi: number
}

export interface FanPeriod {
  index: number
  key: string
  median: number | null
  /** 由外到內（最寬的在前） */
  bands: FanBand[]
  /** 樣本數（由樣本計算時才有） */
  n: number | null
  /** 實際值（有給 actualField 時） */
  actual: number | null
  datum: Record<string, unknown>
}

export interface FanOptions {
  xField: string
  /** 每期原始樣本的欄位（數字陣列）；有給時分位數由樣本算 */
  samplesField?: string
  /** 由樣本算時的分位數層（百分位），預設 [[5, 95], [25, 75]] */
  bands?: ReadonlyArray<readonly [number, number]>
  /** 已算好的分位數欄位：每層 [下限欄位, 上限欄位]，順序同 bands */
  bandFields?: ReadonlyArray<readonly [string, string]>
  medianField?: string
  actualField?: string
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

/** 已排序陣列的分位數（線性內插，p 為 0～100） */
export function quantileSorted(sorted: readonly number[], p: number): number | null {
  const n = sorted.length
  if (!n) return null
  const h = (Math.min(100, Math.max(0, p)) / 100) * (n - 1)
  const lo = Math.floor(h)
  const hi = Math.min(n - 1, lo + 1)
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo])
}

export const DEFAULT_FAN_BANDS: ReadonlyArray<readonly [number, number]> = [
  [5, 95],
  [25, 75],
]

/** 整理每一期；算不出中位數也沒有任何分位帶的期略過 */
export function fanPeriods(data: readonly Record<string, unknown>[], opts: FanOptions): FanPeriod[] {
  const bandDefs = (opts.bands?.length ? opts.bands : DEFAULT_FAN_BANDS).map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as [number, number])
  const out: FanPeriod[] = []
  data.forEach((d, i) => {
    if (!d || typeof d !== 'object') return
    const key = String(d[opts.xField] ?? i)
    let median: number | null = null
    let bands: FanBand[] = []
    let n: number | null = null
    const samples = opts.samplesField ? d[opts.samplesField] : undefined
    if (opts.samplesField && Array.isArray(samples)) {
      const xs = samples.map(num).filter((v): v is number => v !== null).sort((a, b) => a - b)
      if (!xs.length) return
      n = xs.length
      median = quantileSorted(xs, 50)
      bands = bandDefs.map((p) => ({ p, lo: quantileSorted(xs, p[0]) as number, hi: quantileSorted(xs, p[1]) as number }))
    } else {
      median = opts.medianField ? num(d[opts.medianField]) : null
      bands = (opts.bandFields ?? []).flatMap(([lf, hf], k) => {
        let lo = num(d[lf])
        let hi = num(d[hf])
        if (lo === null || hi === null) return []
        if (lo > hi) [lo, hi] = [hi, lo]
        const p = bandDefs[k] ?? ([0, 100] as [number, number])
        return [{ p, lo, hi }]
      })
      if (median === null && !bands.length) return
    }
    // 由外到內：寬的在前
    bands.sort((a, b) => b.hi - b.lo - (a.hi - a.lo))
    out.push({ index: out.length, key, median, bands, n, actual: opts.actualField ? num(d[opts.actualField]) : null, datum: d })
  })
  return out
}

/** 數值軸範圍（含實際值與額外值）；上下各留 5% */
export function fanDomain(periods: readonly FanPeriod[], extra: ReadonlyArray<number | null | undefined> = []): [number, number] {
  const vals: number[] = []
  for (const p of periods) {
    for (const b of p.bands) vals.push(b.lo, b.hi)
    if (p.median !== null) vals.push(p.median)
    if (p.actual !== null) vals.push(p.actual)
  }
  for (const v of extra) if (typeof v === 'number' && Number.isFinite(v)) vals.push(v)
  if (!vals.length) return [0, 1]
  const lo = minOf(vals)
  const hi = maxOf(vals)
  if (lo === hi) return lo === 0 ? [0, 1] : [lo - Math.abs(lo) * 0.1, hi + Math.abs(hi) * 0.1]
  const pad = (hi - lo) * 0.05
  return [lo - pad, hi + pad]
}

/** 實際值跑出最外層帶的期（above：高於上緣、below：低於下緣） */
export function fanOutside(periods: readonly FanPeriod[]): Array<{ period: FanPeriod; side: 'above' | 'below' }> {
  const out: Array<{ period: FanPeriod; side: 'above' | 'below' }> = []
  for (const p of periods) {
    const outer = p.bands[0]
    if (p.actual === null || !outer) continue
    if (p.actual > outer.hi) out.push({ period: p, side: 'above' })
    else if (p.actual < outer.lo) out.push({ period: p, side: 'below' })
  }
  return out
}

/** 最外層帶最寬的一期（分布最散） */
export function widestFan(periods: readonly FanPeriod[]): FanPeriod | null {
  let best: FanPeriod | null = null
  for (const p of periods) {
    const b = p.bands[0]
    if (!b) continue
    if (!best || b.hi - b.lo > best.bands[0].hi - best.bands[0].lo) best = p
  }
  return best
}

/** 從 from 往 dir 方向找下一個跑出最外層帶的期（索引），到底後從另一端繼續；沒有時為 −1 */
export function nextFanOutside(periods: readonly FanPeriod[], from: number | null, dir: 1 | -1): number {
  const hits = new Set(fanOutside(periods).map((o) => periods.indexOf(o.period)))
  const n = periods.length
  const start = from ?? (dir === 1 ? -1 : n)
  for (let k = 1; k <= n; k++) {
    const i = (((start + dir * k) % n) + n) % n
    if (hits.has(i)) return i
  }
  return -1
}

export interface FanCoverage {
  /** 這一層的分位數，例如 [5, 95] */
  p: [number, number]
  /** 有實際值也有這一層的期數 */
  n: number
  /** 其中落在帶內（含邊緣）的期數 */
  inside: number
  /** 實際比例、理論比例（0～1） */
  share: number
  expected: number
  /** narrow：落在帶內的明顯太少；wide：明顯太多；ok：看不出不同 */
  verdict: 'narrow' | 'wide' | 'ok'
}

/** 二項分配 P(X ≤ k)，n 次、每次成功機率 p */
function binomialCdf(k: number, n: number, p: number): number {
  if (k >= n) return 1
  if (k < 0) return 0
  if (p <= 0) return 1
  if (p >= 1) return 0
  let logC = 0
  let sum = 0
  for (let i = 0; i <= k; i++) {
    if (i > 0) logC += Math.log((n - i + 1) / i)
    sum += Math.exp(logC + i * Math.log(p) + (n - i) * Math.log(1 - p))
  }
  return Math.min(1, sum)
}

/**
 * 帶子準不準：P5–P95 理論上應包住 90% 的實際值
 * 用二項檢定（兩端各 2.5%）判斷是不是明顯太窄或太寬；期數少時多半是 ok
 */
export function fanCoverage(periods: readonly FanPeriod[]): FanCoverage[] {
  const map = new Map<string, FanCoverage>()
  for (const d of periods) {
    if (d.actual === null) continue
    for (const b of d.bands) {
      const id = b.p.join('-')
      const c = map.get(id) ?? { p: b.p, n: 0, inside: 0, share: 0, expected: (b.p[1] - b.p[0]) / 100, verdict: 'ok' as const }
      c.n++
      if (d.actual >= b.lo && d.actual <= b.hi) c.inside++
      map.set(id, c)
    }
  }
  return [...map.values()]
    .map((c) => {
      const low = binomialCdf(c.inside, c.n, c.expected) <= 0.025
      const high = 1 - binomialCdf(c.inside - 1, c.n, c.expected) <= 0.025
      return { ...c, share: c.inside / c.n, verdict: low ? ('narrow' as const) : high ? ('wide' as const) : ('ok' as const) }
    })
    .sort((a, b) => b.expected - a.expected)
}

export interface FanSpanSummary {
  periods: number
  /** 段內中位數的平均；其他期的平均（選到全部時為 null） */
  median: number | null
  restMedian: number | null
  /** 最外層帶的平均寬度 */
  width: number | null
  restWidth: number | null
  /** 段內實際值跑出最外層帶的期數 */
  outside: number
}

/** 一段期間（索引，含頭尾）與其他期比較：中位數、最外層帶的寬度；範圍不合理時為 null */
export function fanSpanSummary(periods: readonly FanPeriod[], from: number, to: number): FanSpanSummary | null {
  if (from < 0 || to >= periods.length || from > to) return null
  const inside = periods.slice(from, to + 1)
  const rest = [...periods.slice(0, from), ...periods.slice(to + 1)]
  const avg = (vs: number[]) => (vs.length ? vs.reduce((a, v) => a + v, 0) / vs.length : null)
  const medians = (l: readonly FanPeriod[]) => avg(l.flatMap((p) => (p.median === null ? [] : [p.median])))
  const widths = (l: readonly FanPeriod[]) => avg(l.flatMap((p) => (p.bands[0] ? [p.bands[0].hi - p.bands[0].lo] : [])))
  return { periods: inside.length, median: medians(inside), restMedian: medians(rest), width: widths(inside), restWidth: widths(rest), outside: fanOutside(inside).length }
}
