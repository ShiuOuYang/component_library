/**
 * 蜂群圖（beeswarm）的分組、統計與點位計算。
 *
 * 每一筆量測畫成一個點，沿數值軸放在真正的位置；同一組裡數值太近、會疊在一起的點往兩側推開，
 * 最後看起來像一群蜜蜂。和直方圖不同的是每一筆都看得到（可以滑過、點選），
 * 適合幾十到幾百筆、需要追到個別樣本的品質資料。
 *
 * 推開的做法（swarmOffsets）：依數值由小到大逐點放；每一點先試放在中線（偏移 0），
 * 和已放好的點太近就試「剛好貼著某個鄰點」的上下位置，取離中線最近、又不跟任何點重疊的那個。
 * 只需要檢查數值方向距離小於直徑的鄰點；鄰點依偏移排好，從中線往外走一趟就找到位置。
 */
import { maxOf, minOf } from './extent'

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
  let lo = minOf(xs)
  let hi = maxOf(xs)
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
  const order = positions.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p || a.i - b.i)
  const out: number[] = new Array(positions.length).fill(0)
  /** 已經放好、數值方向距離小於直徑的鄰點，依偏移由小到大 */
  let near: { p: number; o: number }[] = []
  for (const { p, i } of order) {
    near = near.filter((q) => p - q.p < d)
    /**
     * 從中線往一邊走，被鄰點擋到就移到剛好貼著它的位置，直到沒有人擋。
     * ✅ 走一趟就夠：移過去之後還會擋到的，偏移一定更大（還沒走到）
     */
    const free = (dir: 1 | -1) => {
      let o = 0
      for (let k = dir > 0 ? 0 : near.length - 1; k >= 0 && k < near.length; k += dir) {
        const reach2 = d * d - (p - near[k].p) ** 2
        if ((o - near[k].o) ** 2 < reach2 - 1e-6) o = near[k].o + dir * Math.sqrt(reach2)
      }
      return o
    }
    const [up, down] = [free(1), free(-1)]
    // 離中線近的優先；一樣近時先放上面（正），下一個同距離的就會落到下面
    const o = up <= -down ? up : down
    const at = near.findIndex((q) => q.o > o)
    near.splice(at < 0 ? near.length : at, 0, { p, o })
    out[i] = o
  }
  return out
}

/** 點與點之間留的空隙 */
const gapOf = (radius: number) => (radius >= 3 ? 1 : 0.5)

/**
 * 不用真的排就知道一定放不下：某一段（一個點那麼寬）裡的點，比最密的排法還多。
 * 兩兩相距至少 d 的點，在寬 d、長 L 的長條裡最多大約 2 × (L / d + 1) 個；多抓一點，說放不下就是真的放不下
 */
function cannotFit(positions: readonly number[], radius: number, maxOffset: number): boolean {
  const d = radius * 2 + gapOf(radius)
  const room = 2.5 * ((2 * maxOffset) / d + 1)
  if (positions.length <= room) return false
  const sorted = Float64Array.from(positions).sort()
  const k = Math.ceil(room)
  for (let i = k; i < sorted.length; i++) if (sorted[i] - sorted[i - k] < d) return true
  return false
}

/**
 * 幾萬筆的一組：一定會互相蓋住，改成依附近的點有多密決定散多開，看起來是分布的形狀。
 * 用黃金比例一個接一個錯開，每次結果都一樣
 */
function spreadOffsets(positions: readonly number[], radius: number, maxOffset: number): number[] {
  const lim = Math.max(0, maxOffset - radius)
  const size = Math.max(4, radius * 2)
  const from = minOf(positions)
  const bins = new Float64Array(Math.floor((maxOf(positions) - from) / size) + 3)
  const place = (p: number) => (p - from) / size + 0.5
  // 每一點分給左右兩格，密度才是平滑的
  for (const p of positions) {
    const at = place(p)
    const b = Math.floor(at)
    bins[b] += 1 - (at - b)
    bins[b + 1] += at - b
  }
  const peak = maxOf(bins)
  return positions.map((p, i) => {
    const at = place(p)
    const b = Math.floor(at)
    const density = (bins[b] * (1 - (at - b)) + bins[b + 1] * (at - b)) / peak
    return (((i * 0.6180339887498949) % 1) * 2 - 1) * lim * density
  })
}

/** 一組超過這麼多筆、又一定放不下：不逐點排（要好幾秒，排出來也只是塞滿整條帶子） */
const MANY_IN_GROUP = 1500

/**
 * 把每組的點排進固定寬度的帶子裡：放不下時把點縮小（最小 minRadius）；仍放不下就回報 overflow，
 * 超出的點壓在帶子邊緣；一組有幾千筆時改成依密度散開（呼叫端可以提示「點太多，建議改用直方圖或箱型圖」）。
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
  // ✅ 一定放不下的大小不用排
  while (r > minRadius && groupPositions.some((ps) => cannotFit(ps, r, maxOffset))) r = Math.max(minRadius, r * 0.85)
  const crowded = groupPositions.some((ps) => ps.length > MANY_IN_GROUP && cannotFit(ps, r, maxOffset))
  const reach = (os: readonly number[]) => maxOf(os.map(Math.abs), 0) + r
  /** 有一組要改看分布的形狀，其他放不下的組也一樣，整張圖才是同一種排法 */
  const place = (ps: readonly number[]) => {
    if (crowded && ps.length > MANY_IN_GROUP) return spreadOffsets(ps, r, maxOffset)
    const os = swarmOffsets(ps, r, gapOf(r))
    return crowded && reach(os) > maxOffset ? spreadOffsets(ps, r, maxOffset) : os
  }
  for (;;) {
    const offsets = groupPositions.map(place)
    const widest = maxOf(offsets.map(reach), 0)
    if (widest <= maxOffset || r <= minRadius) {
      const lim = Math.max(0, maxOffset - r)
      const overflow = widest > maxOffset + 1e-6 || crowded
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
    min: minOf(vals),
    max: maxOf(vals),
    out: points.filter((p) => p.status !== 'ok').length,
  }
}
