/**
 * 環狀熱度圖計算
 *
 * 一圈是一個類別（例如星期幾、產線），一格扇區是一個週期位置（例如 24 小時、12 個月），
 * 適合看有週期性的事件：警報、停機、客訴集中在哪些時段。
 */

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
  rows: Record<string, unknown>[]
}

export interface RadialHeatmapResult {
  rings: string[]
  sectors: string[]
  /** 依 ri、si 排列：cells[ri * sectors.length + si] */
  cells: RadialCell[]
  /** 每圈、每扇區的合計（只算有值的格） */
  ringTotals: number[]
  sectorTotals: number[]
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
  rings.forEach((ring, ri) => sectors.forEach((sector, si) => cells.push({ ring, sector, ri, si, value: null, count: 0, rows: [] })))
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
    if (agg === 'count') c.value = c.count > 0 ? c.count : null
    else if (nums[k] === 0) c.value = null
    else c.value = agg === 'sum' ? sums[k] : agg === 'mean' ? sums[k] / nums[k] : maxs[k]
  })
  const ringTotals = rings.map((_, ri) => cells.slice(ri * S, ri * S + S).reduce((s, c) => s + (c.value ?? 0), 0))
  const sectorTotals = sectors.map((_, si) => rings.reduce((s, _r, ri) => s + (cells[ri * S + si].value ?? 0), 0))
  const vals = cells.map((c) => c.value).filter((v): v is number => v !== null)
  let domain: [number, number] = vals.length ? [Math.min(...vals), Math.max(...vals)] : [0, 1]
  if (domain[0] === domain[1]) domain = domain[0] === 0 ? [0, 1] : [Math.min(0, domain[0]), Math.max(0, domain[1])]
  return { rings, sectors, cells, ringTotals, sectorTotals, domain }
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
