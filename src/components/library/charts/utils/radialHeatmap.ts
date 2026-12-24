/**
 * 環狀熱度圖計算
 *
 * 一圈是一個類別（例如星期幾、產線），一格扇區是一個週期位置（例如 24 小時、12 個月），
 * 適合看有週期性的事件：警報、停機、客訴集中在哪些時段。
 */
import { extentOf, maxOf } from './extent'

export type RadialAggregate = 'sum' | 'mean' | 'count' | 'max'

export interface RadialCell {
  ring: string
  sector: string
  /** 圈、扇區的索引 */
  ri: number
  si: number
  /** 彙總值；沒有資料時為 null */
  value: number | null
  /** 落在這格的列數 */
  count: number
  /** 其中有數值的列數（計算筆數時同 count） */
  n: number
  rows: Record<string, unknown>[]
}

export interface RadialHeatmapResult {
  rings: string[]
  sectors: string[]
  /** 依 ri、si 排列：cells[ri * sectors.length + si] */
  cells: RadialCell[]
  /** 每圈、每扇區用同一種方式彙總：加總與筆數是合計，平均是全部資料的平均，最大是最大值；沒有值時為 0 */
  ringTotals: number[]
  sectorTotals: number[]
  /** 全部資料的彙總 */
  total: number
  aggregate: RadialAggregate
  /** 有值的格的最小、最大值；沒有值時 [0, 1] */
  domain: [number, number]
}

export interface RadialOptions {
  ringField: string
  sectorField: string
  /** 數值欄位；aggregate 為 count 時可不給 */
  valueField?: string
  aggregate?: RadialAggregate
  /** 圈的順序（內到外）；沒列到的依出現順序接在後面 */
  rings?: readonly string[]
  /** 扇區順序（從 12 點方向順時針）；沒列到的依出現順序接在後面 */
  sectors?: readonly string[]
}

const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN)

function order(given: readonly string[] | undefined, seen: string[]): string[] {
  const list = [...(given ?? [])]
  for (const s of seen) if (!list.includes(s)) list.push(s)
  return list
}

/** 把幾格合成一個數字：加總與筆數相加、平均依筆數加權、最大取最大值；都沒有值時為 null */
export function combineCells(cells: readonly RadialCell[], aggregate: RadialAggregate): number | null {
  const list = cells.flatMap((c) => (c.value === null ? [] : [{ v: c.value, n: c.n }]))
  if (!list.length) return null
  if (aggregate === 'max') return maxOf(list.map((c) => c.v))
  if (aggregate === 'mean') return list.reduce((s, c) => s + c.v * c.n, 0) / list.reduce((s, c) => s + c.n, 0)
  return list.reduce((s, c) => s + c.v, 0)
}

export function radialHeatmap(data: readonly Record<string, unknown>[], opts: RadialOptions): RadialHeatmapResult {
  const agg = opts.aggregate ?? (opts.valueField ? 'sum' : 'count')
  const seenR: string[] = []
  const seenS: string[] = []
  const rows = data.filter((d) => d && typeof d === 'object' && d[opts.ringField] != null && d[opts.sectorField] != null)
  for (const d of rows) {
    const r = String(d[opts.ringField])
    const s = String(d[opts.sectorField])
    if (!seenR.includes(r)) seenR.push(r)
    if (!seenS.includes(s)) seenS.push(s)
  }
  const rings = order(opts.rings, seenR)
  const sectors = order(opts.sectors, seenS)
  const S = sectors.length
  const cells: RadialCell[] = []
  rings.forEach((ring, ri) => sectors.forEach((sector, si) => cells.push({ ring, sector, ri, si, value: null, count: 0, n: 0, rows: [] })))
  const sums = new Array<number>(cells.length).fill(0)
  const nums = new Array<number>(cells.length).fill(0)
  const maxs = new Array<number>(cells.length).fill(-Infinity)
  for (const d of rows) {
    const ri = rings.indexOf(String(d[opts.ringField]))
    const si = sectors.indexOf(String(d[opts.sectorField]))
    const k = ri * S + si
    cells[k].count++
    cells[k].rows.push(d)
    if (agg === 'count') continue
    const v = num(opts.valueField ? d[opts.valueField] : NaN)
    if (!Number.isFinite(v)) continue
    sums[k] += v
    nums[k]++
    if (v > maxs[k]) maxs[k] = v
  }
  cells.forEach((c, k) => {
    c.n = agg === 'count' ? c.count : nums[k]
    if (agg === 'count') c.value = c.count > 0 ? c.count : null
    else if (nums[k] === 0) c.value = null
    else c.value = agg === 'sum' ? sums[k] : agg === 'mean' ? sums[k] / nums[k] : maxs[k]
  })
  // 🔧 平均、最大不能把各格相加：10 °C 與 12 °C 的平均不是 22
  const ringTotals = rings.map((_, ri) => combineCells(cells.slice(ri * S, ri * S + S), agg) ?? 0)
  const sectorTotals = sectors.map((_, si) => combineCells(rings.map((_r, ri) => cells[ri * S + si]), agg) ?? 0)
  const vals = cells.map((c) => c.value).filter((v): v is number => v !== null)
  let domain: [number, number] = vals.length ? extentOf(vals) : [0, 1]
  if (domain[0] === domain[1]) domain = domain[0] === 0 ? [0, 1] : [Math.min(0, domain[0]), Math.max(0, domain[1])]
  return { rings, sectors, cells, ringTotals, sectorTotals, total: combineCells(cells, agg) ?? 0, aggregate: agg, domain }
}

/** 值最大的格；全部沒有值時為 null */
export function peakCell(r: RadialHeatmapResult): RadialCell | null {
  let best: RadialCell | null = null
  for (const c of r.cells) if (c.value !== null && (best === null || c.value > (best.value as number))) best = c
  return best
}

/** 某扇區佔全部的比例（總和為 0 時為 0） */
export function sectorShare(r: RadialHeatmapResult, si: number): number {
  const total = r.sectorTotals.reduce((s, v) => s + v, 0)
  return total > 0 ? (r.sectorTotals[si] ?? 0) / total : 0
}

export interface RadialSpanSummary {
  /** 範圍內的扇區索引（順時針） */
  sectors: number[]
  /** 範圍內、範圍外的彙總值；沒有資料時為 null */
  value: number | null
  rest: number | null
  /** 佔全部的比例；平均與最大沒有這個意義，為 null */
  share: number | null
  /** 平均分布時應佔的比例 */
  expected: number
  /** 範圍內各圈的彙總值，由大到小；沒有資料的圈不列 */
  rings: { ring: string; value: number }[]
}

/** 從扇區 from 順時針到 to（含頭尾，可跨過 12 點方向，例如 22 時～5 時）的彙總；索引不合理時為 null */
export function radialSpan(r: RadialHeatmapResult, from: number, to: number): RadialSpanSummary | null {
  const S = r.sectors.length
  const ok = (i: number) => Number.isInteger(i) && i >= 0 && i < S
  if (!ok(from) || !ok(to)) return null
  const len = ((to - from + S) % S) + 1
  const sectors = Array.from({ length: len }, (_, k) => (from + k) % S)
  const set = new Set(sectors)
  const inside = r.cells.filter((c) => set.has(c.si))
  const value = combineCells(inside, r.aggregate)
  const additive = r.aggregate === 'sum' || r.aggregate === 'count'
  return {
    sectors,
    value,
    rest: combineCells(r.cells.filter((c) => !set.has(c.si)), r.aggregate),
    share: additive ? (r.total > 0 ? (value ?? 0) / r.total : 0) : null,
    expected: len / S,
    rings: r.rings
      .flatMap((ring, ri) => {
        const v = combineCells(inside.filter((c) => c.ri === ri), r.aggregate)
        return v === null ? [] : [{ ring, value: v }]
      })
      .sort((a, b) => b.value - a.value),
  }
}
