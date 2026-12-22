/**
 * 事件時間軸（event drops）的計算
 * - 每筆事件是一個時間點（警報、停機、換線、客訴），依來源分列
 * - 上方的密度條把事件依時間分箱計數，找出最密集的時段
 * - 時間可以是 Date、毫秒數或可解析的字串
 */

export interface EventItem {
  /** 原始資料列索引 */
  index: number
  /** 毫秒 */
  time: number
  source: string
  type: string
  label: string
  datum: Record<string, unknown>
}

export interface EventOptions {
  timeField: string
  sourceField: string
  typeField?: string
  labelField?: string
}

export interface EventBucket {
  t0: number
  t1: number
  count: number
}

/** 時間換成毫秒；無法解析時為 NaN */
export function toTime(v: unknown): number {
  if (v instanceof Date) return v.getTime()
  if (typeof v === 'number') return v
  if (typeof v === 'string' && v.trim() !== '') return new Date(v).getTime()
  return NaN
}

const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v))

/** 整理事件並依時間排序（同時間依原始順序）；時間無法解析的列略過 */
export function eventItems(data: readonly Record<string, unknown>[], o: EventOptions): EventItem[] {
  const out: EventItem[] = []
  data.forEach((d, index) => {
    if (!d || typeof d !== 'object') return
    const time = toTime(d[o.timeField])
    if (!Number.isFinite(time)) return
    out.push({
      index,
      time,
      source: text(d[o.sourceField]),
      type: o.typeField ? text(d[o.typeField]) : '',
      label: o.labelField ? text(d[o.labelField]) : '',
      datum: d,
    })
  })
  return out.sort((a, b) => a.time - b.time || a.index - b.index)
}

/** 來源或類型的順序：先照指定順序，沒列到的依出現順序接在後面 */
export function orderedKeys(items: readonly EventItem[], key: 'source' | 'type', order: readonly string[] = []): string[] {
  const out = [...order]
  const seen = new Set(out)
  for (const it of items) {
    if (!seen.has(it[key])) {
      seen.add(it[key])
      out.push(it[key])
    }
  }
  return out
}

/** 第一個時間 ≥ t 的位置（items 已依時間排序） */
export function lowerBound(items: readonly EventItem[], t: number): number {
  let lo = 0
  let hi = items.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (items[mid].time < t) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** 落在 [t0, t1]（含兩端）的事件 */
export function eventsInRange(items: readonly EventItem[], range: readonly [number, number] | null): EventItem[] {
  if (!range) return [...items]
  const [a, b] = range[0] <= range[1] ? range : [range[1], range[0]]
  const out: EventItem[] = []
  for (let i = lowerBound(items, a); i < items.length && items[i].time <= b; i++) out.push(items[i])
  return out
}

/** 時間範圍等分成 count 箱計數；最後一箱含右端 */
export function eventBuckets(items: readonly EventItem[], domain: readonly [number, number], count: number): EventBucket[] {
  const n = Math.max(1, Math.floor(count))
  const [a, b] = domain
  const w = (b - a) / n
  const out: EventBucket[] = Array.from({ length: n }, (_, i) => ({ t0: a + i * w, t1: i === n - 1 ? b : a + (i + 1) * w, count: 0 }))
  if (!(w > 0)) {
    out[0].count = items.filter((it) => it.time === a).length
    return out
  }
  for (const it of items) {
    if (it.time < a || it.time > b) continue
    out[Math.min(n - 1, Math.floor((it.time - a) / w))].count++
  }
  return out
}

/** 最多事件的一箱；一樣多時取最早的；全部為 0 時為 null */
export function busiestBucket(buckets: readonly EventBucket[]): EventBucket | null {
  let best: EventBucket | null = null
  for (const b of buckets) if (b.count > 0 && (!best || b.count > best.count)) best = b
  return best
}

/** 最接近 t 的事件（距離超過 maxDist 時為 null；items 已依時間排序） */
export function nearestEvent(items: readonly EventItem[], t: number, maxDist = Infinity): EventItem | null {
  if (!items.length) return null
  const i = lowerBound(items, t)
  let best: EventItem | null = null
  for (const j of [i - 1, i]) {
    const it = items[j]
    if (it && (!best || Math.abs(it.time - t) < Math.abs(best.time - t))) best = it
  }
  return best && Math.abs(best.time - t) <= maxDist ? best : null
}

/** 資料的時間範圍；只有一個時間點時前後各放 30 分鐘 */
export function eventDomain(items: readonly EventItem[]): [number, number] | null {
  if (!items.length) return null
  const a = items[0].time
  const b = items[items.length - 1].time
  if (a === b) return [a - 1800000, b + 1800000]
  const pad = (b - a) * 0.02
  return [a - pad, b + pad]
}

export interface EventBurst {
  source: string
  /** 第一筆與最後一筆的時間（毫秒） */
  t0: number
  t1: number
  items: EventItem[]
}

/**
 * 連續密集的事件：同一來源在 windowMs 內發生 minCount 筆以上
 * @description 互相重疊的窗併成一段，所以一段可以比 windowMs 長；依開始時間排序
 */
export function eventBursts(items: readonly EventItem[], windowMs: number, minCount: number): EventBurst[] {
  const need = Math.max(2, Math.floor(minCount))
  if (!(windowMs > 0) || !Number.isFinite(need)) return []
  const bySource = new Map<string, EventItem[]>()
  for (const it of items) {
    const l = bySource.get(it.source)
    if (l) l.push(it)
    else bySource.set(it.source, [it])
  }
  const out: EventBurst[] = []
  for (const [source, list] of bySource) {
    let from = -1
    let to = -1
    const push = () => {
      if (from >= 0) out.push({ source, t0: list[from].time, t1: list[to].time, items: list.slice(from, to + 1) })
    }
    for (let i = 0; i + need - 1 < list.length; i++) {
      const last = i + need - 1
      if (list[last].time - list[i].time > windowMs) continue
      if (from >= 0 && i <= to) to = last
      else {
        push()
        from = i
        to = last
      }
    }
    push()
  }
  return out.sort((a, b) => a.t0 - b.t0 || b.items.length - a.items.length)
}

export interface EventNeighbors {
  /** 前 windowMs 內的其他事件（依時間） */
  before: EventItem[]
  after: EventItem[]
  /** 其他來源最近的前一筆（在 windowMs 內）；找可能的起因用 */
  previousOther: EventItem | null
}

/** 某筆事件前後 windowMs 內還發生了什麼；同一時間的算在之後 */
export function eventsAround(items: readonly EventItem[], item: EventItem, windowMs: number): EventNeighbors {
  const near = eventsInRange(items, [item.time - windowMs, item.time + windowMs]).filter((it) => it.index !== item.index)
  const before = near.filter((it) => it.time < item.time)
  const others = before.filter((it) => it.source !== item.source)
  return { before, after: near.filter((it) => it.time >= item.time), previousOther: others[others.length - 1] ?? null }
}

export interface EventRate {
  /** 每小時筆數 */
  inside: number
  outside: number
}

/** 範圍內與其他時間的發生頻率；範圍涵蓋全部或時間長度為 0 時為 null */
export function eventRate(items: readonly EventItem[], range: readonly [number, number]): EventRate | null {
  if (!items.length) return null
  const first = items[0].time
  const last = items[items.length - 1].time
  const a = Math.max(first, Math.min(range[0], range[1]))
  const b = Math.min(last, Math.max(range[0], range[1]))
  const span = b - a
  const rest = last - first - span
  if (!(span > 0) || !(rest > 0)) return null
  const n = eventsInRange(items, [a, b]).length
  return { inside: n / (span / 3600000), outside: (items.length - n) / (rest / 3600000) }
}
