/**
 * 蜂群圖（beeswarm）的分組、統計與點位計算。
 *
 * 每一筆量測畫成一個點，沿數值軸放在真正的位置；同一組裡數值太近、會疊在一起的點往兩側推開，
 * 最後看起來像一群蜜蜂。和直方圖不同的是每一筆都看得到（可以滑過、點選），
 * 適合幾十到幾百筆、需要追到個別樣本的品質資料。
 *
 * 推開的做法（swarmOffsets）：依數值由小到大逐點放；每一點先試放在中線（偏移 0），
 * 和已放好的點太近就試「剛好貼著某個鄰點」的上下位置，取離中線最近、又不跟任何點重疊的那個。
 * 只需要檢查數值方向距離小於直徑的鄰點，所以排序後是近似線性的。
 */

export interface BeeswarmDatum {
  value: number | null | undefined
  /** 組別（例如作業員、機台）；不給時全部算同一組 */
  group?: string
  /** 這一筆的名稱（序號、批號），tooltip 與事件用 */
  label?: string
  id?: string | number
  /** 覆蓋這一點的顏色 */
  color?: string
}

export interface BeeswarmSpec {
  lsl?: number | null
  usl?: number | null
}

export type BeeswarmStatus = 'ok' | 'low' | 'high'

export interface BeeswarmPoint {
  /** 在原始 data 的索引 */
  index: number
  group: string
  value: number
  label: string
  id?: string | number
  color?: string
  status: BeeswarmStatus
}

export interface BeeswarmStats {
  n: number
  mean: number
  median: number
  min: number
  max: number
  /** 低於 LSL / 高於 USL 的筆數（沒有規格時為 0） */
  below: number
  above: number
}

export interface BeeswarmGroup {
  name: string
  /** 依數值由小到大 */
  points: BeeswarmPoint[]
  stats: BeeswarmStats | null
}

export function beeswarmStatus(value: number, spec: BeeswarmSpec = {}): BeeswarmStatus {
  if (spec.lsl != null && value < spec.lsl) return 'low'
  if (spec.usl != null && value > spec.usl) return 'high'
  return 'ok'
}

export function beeswarmStats(points: readonly BeeswarmPoint[]): BeeswarmStats | null {
  const n = points.length
  if (!n) return null
  const xs = points.map((p) => p.value).sort((a, b) => a - b)
  const mid = n >> 1
  return {
    n,
    mean: xs.reduce((a, b) => a + b, 0) / n,
    median: n % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2,
    min: xs[0],
    max: xs[n - 1],
    below: points.filter((p) => p.status === 'low').length,
    above: points.filter((p) => p.status === 'high').length,
  }
}

/**
 * 分組：非有限數值略過；組的順序依 order（沒列到的接在後面、依第一次出現的順序）
 * @param fallbackGroup 沒有 group 的資料歸到這一組
 */
export function beeswarmGroups(data: readonly BeeswarmDatum[], o: { order?: readonly string[]; spec?: BeeswarmSpec; fallbackGroup?: string } = {}): BeeswarmGroup[] {
  const fallback = o.fallbackGroup ?? ''
  const byName = new Map<string, BeeswarmPoint[]>()
  for (const name of o.order ?? []) byName.set(name, [])
  data.forEach((d, index) => {
    const v = d.value
    if (typeof v !== 'number' || !Number.isFinite(v)) return
    const group = d.group ?? fallback
    if (!byName.has(group)) byName.set(group, [])
    byName.get(group)!.push({
      index,
      group,
      value: v,
      label: d.label ?? '',
      ...(d.id !== undefined ? { id: d.id } : {}),
      ...(d.color ? { color: d.color } : {}),
      status: beeswarmStatus(v, o.spec),
    })
  })
  return [...byName].map(([name, points]) => {
    const sorted = points.sort((a, b) => a.value - b.value || a.index - b.index)
    return { name, points: sorted, stats: beeswarmStats(sorted) }
  })
}

/** 數值範圍：含所有資料與規格線；只有一個值時往兩側各撐開一點 */
export function beeswarmDomain(groups: readonly BeeswarmGroup[], extra: readonly (number | null | undefined)[] = []): [number, number] {
  const xs = groups.flatMap((g) => g.points.map((p) => p.value))
  for (const e of extra) if (typeof e === 'number' && Number.isFinite(e)) xs.push(e)
  if (!xs.length) return [0, 1]
  let lo = Math.min(...xs)
  let hi = Math.max(...xs)
  if (lo === hi) {
    // 🔧 全部相同：比例尺會退化成一個點
    const pad = lo === 0 ? 1 : Math.abs(lo) * 0.1
    lo -= pad
    hi += pad
  }
  return [lo, hi]
}

/**
 * 每一點離中線的偏移（像素）
 * @param positions 每一點在數值軸上的像素位置（不需排序）
 * @param radius 點的半徑
 * @param gap 點與點之間至少留的空隙
 * @returns 與 positions 同順序的偏移；正負交替往兩側長
 */
export function swarmOffsets(positions: readonly number[], radius: number, gap = 1): number[] {
  const d = radius * 2 + gap
  const d2 = d * d
  const order = positions.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p || a.i - b.i)
  const placed: { p: number; o: number }[] = []
  const out: number[] = new Array(positions.length).fill(0)
  for (const { p, i } of order) {
    // 數值方向距離小於直徑的鄰點（已依位置排序，從最後一個往回找）
    const near: { p: number; o: number }[] = []
    for (let k = placed.length - 1; k >= 0 && p - placed[k].p < d; k--) near.push(placed[k])
    const candidates = [0]
    for (const q of near) {
      const dy = Math.sqrt(Math.max(0, d2 - (p - q.p) ** 2))
      candidates.push(q.o + dy, q.o - dy)
    }
    // 離中線近的優先；一樣近時先放上面（正），下一個同距離的就會落到下面
    candidates.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a)
    const ok = (o: number) => near.every((q) => (p - q.p) ** 2 + (o - q.o) ** 2 >= d2 - 1e-6)
    const o = candidates.find(ok) ?? 0
    placed.push({ p, o })
    out[i] = o
  }
  return out
}

/**
 * 把每組的點排進固定寬度的帶子裡：放不下時把點縮小（最小 minRadius）；仍放不下就回報 overflow，
 * 超出的點壓在帶子邊緣（呼叫端可以提示「點太多，建議改用直方圖或箱型圖」）。
 * @param groupPositions 每組的點在數值軸上的像素位置
 * @param maxOffset 帶子半寬
 */
export function fitSwarm(
  groupPositions: readonly (readonly number[])[],
  radius: number,
  maxOffset: number,
  minRadius = 1.5,
): { radius: number; offsets: number[][]; overflow: boolean } {
  let r = Math.max(minRadius, radius)
  for (;;) {
    const gap = r >= 3 ? 1 : 0.5
    const offsets = groupPositions.map((ps) => swarmOffsets(ps, r, gap))
    const widest = Math.max(0, ...offsets.flat().map((o) => Math.abs(o) + r))
    if (widest <= maxOffset || r <= minRadius) {
      const lim = Math.max(0, maxOffset - r)
      const overflow = widest > maxOffset + 1e-6
      return { radius: r, offsets: overflow ? offsets.map((os) => os.map((o) => Math.max(-lim, Math.min(lim, o)))) : offsets, overflow }
    }
    r = Math.max(minRadius, r * 0.85)
  }
}

export interface BeeswarmRangeSummary {
  lo: number
  hi: number
  /** 落在 [lo, hi] 的點數與全部點數 */
  count: number
  total: number
  /** count / total（沒有點時為 0） */
  share: number
  /** 每組落在範圍內的點數 */
  groups: { name: string; count: number; n: number }[]
}

/** 數值範圍 [lo, hi]（含端點）內有幾個點，整體與各組 */
export function beeswarmRangeSummary(groups: readonly BeeswarmGroup[], lo: number, hi: number): BeeswarmRangeSummary {
  const a = Math.min(lo, hi)
  const b = Math.max(lo, hi)
  const per = groups.map((g) => ({ name: g.name, count: g.points.filter((p) => p.value >= a && p.value <= b).length, n: g.points.length }))
  const count = per.reduce((s, g) => s + g.count, 0)
  const total = per.reduce((s, g) => s + g.n, 0)
  return { lo: a, hi: b, count, total, share: total ? count / total : 0, groups: per }
}

export interface BeeswarmSelectionStats {
  count: number
  mean: number
  min: number
  max: number
  /** 超出規格的點數 */
  out: number
}

/** 選取的點的統計；沒有點時為 null */
export function beeswarmSelectionStats(points: readonly BeeswarmPoint[]): BeeswarmSelectionStats | null {
  if (!points.length) return null
  const vals = points.map((p) => p.value)
  return {
    count: points.length,
    mean: vals.reduce((s, v) => s + v, 0) / vals.length,
    min: Math.min(...vals),
    max: Math.max(...vals),
    out: points.filter((p) => p.status !== 'ok').length,
  }
}
