/**
 * 分位數帶狀圖（fan chart）計算
 *
 * 每期一組分布：中位數一條線，外面一層層的分位數帶（例如 P25–P75、P5–P95）。
 * 看得出製程分布隨時間變寬、變窄或偏移，也能把實際值疊上去看有沒有跑出預期範圍。
 */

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
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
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
