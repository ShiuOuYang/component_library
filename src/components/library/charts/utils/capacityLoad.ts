/**
 * 產能負荷（Capacity load）：各工作中心每個期間（週）的負荷與產能比較，以及把超載的工作移到別的期間的建議。
 *
 * - 負荷 = 該期間排在這個工作中心的所有工作時數；產能可以每期相同或逐期不同
 * - 超載 = 負荷 − 產能（> 0 時）
 * - 建議（貪婪法）：依期間順序處理超載的期間，挑可移動的工作（優先序低、時數小的先），
 *   移到最近、放得下的期間；先往前（提早做），往後時不能超過交期（due）。工作不拆開。
 */

export interface LoadItem {
  id: string
  /** 訂單 / 工單（同一張單用同一個顏色） */
  order: string
  workCenter: string
  /** 期間 key（必須在 periods 裡） */
  period: string
  hours: number
  /** 優先序：數字越大越重要、越晚才被移動（預設 0） */
  priority?: number
  /** 可以移動（預設 true） */
  movable?: boolean
  /** 最晚可以排到哪一期（往後移時不超過）；沒給時不限 */
  due?: string
}

/** 產能：每個工作中心一個數字（每期相同），或逐期的數字 */
export type CapacityMap = Record<string, number | Record<string, number>>

export interface PeriodLoad {
  period: string
  load: number
  capacity: number
  /** 負荷 ÷ 產能；產能為 0 時為 null */
  utilization: number | null
  overload: number
  /** 依訂單堆疊（依訂單第一次出現的順序） */
  segments: { order: string; hours: number; items: LoadItem[] }[]
}

export function capacityOf(capacity: CapacityMap, workCenter: string, period: string): number {
  const c = capacity[workCenter]
  if (typeof c === 'number') return Math.max(0, c)
  if (c && typeof c[period] === 'number') return Math.max(0, c[period])
  return 0
}

const hoursOf = (i: LoadItem) => (Number.isFinite(i.hours) && i.hours > 0 ? i.hours : 0)

/** 某個工作中心每一期的負荷 */
export function periodLoads(items: LoadItem[], periods: string[], capacity: CapacityMap, workCenter: string): PeriodLoad[] {
  const orderIndex = new Map<string, number>()
  for (const i of items) if (!orderIndex.has(i.order)) orderIndex.set(i.order, orderIndex.size)
  return periods.map((period) => {
    const here = items.filter((i) => i.workCenter === workCenter && i.period === period)
    const byOrder = new Map<string, { order: string; hours: number; items: LoadItem[] }>()
    for (const i of here) {
      const seg = byOrder.get(i.order) ?? { order: i.order, hours: 0, items: [] }
      seg.hours += hoursOf(i)
      seg.items.push(i)
      byOrder.set(i.order, seg)
    }
    const load = here.reduce((s, i) => s + hoursOf(i), 0)
    const cap = capacityOf(capacity, workCenter, period)
    return {
      period,
      load,
      capacity: cap,
      utilization: cap > 0 ? load / cap : null,
      overload: Math.max(0, load - cap),
      segments: [...byOrder.values()].sort((a, b) => orderIndex.get(a.order)! - orderIndex.get(b.order)!),
    }
  })
}

export interface LoadMove {
  itemId: string
  order: string
  hours: number
  from: string
  to: string
}

/**
 * 建議的移動（不改原陣列）。回傳移動清單與套用後的工作。
 * 一期移出時，只移到能把超載降下來為止；找不到放得下的期間時保留超載。
 */
export function suggestLoadMoves(items: LoadItem[], periods: string[], capacity: CapacityMap, workCenter: string): { moves: LoadMove[]; items: LoadItem[] } {
  const work = items.map((i) => ({ ...i }))
  const idx = new Map(periods.map((p, i) => [p, i]))
  const loadAt = (p: string) => work.filter((i) => i.workCenter === workCenter && i.period === p).reduce((s, i) => s + hoursOf(i), 0)
  const moves: LoadMove[] = []
  for (const p of periods) {
    let over = loadAt(p) - capacityOf(capacity, workCenter, p)
    if (over <= 0) continue
    const candidates = work
      .filter((i) => i.workCenter === workCenter && i.period === p && i.movable !== false && hoursOf(i) > 0)
      .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0) || hoursOf(a) - hoursOf(b))
    for (const item of candidates) {
      if (over <= 0) break
      const here = idx.get(p)!
      const dueIdx = item.due !== undefined && idx.has(item.due) ? idx.get(item.due)! : periods.length - 1
      // 候選期間：先往前（近的先），再往後到交期為止
      const targets: number[] = []
      for (let d = 1; d < periods.length; d++) {
        if (here - d >= 0) targets.push(here - d)
      }
      for (let d = 1; here + d <= dueIdx; d++) targets.push(here + d)
      const to = targets.find((t) => capacityOf(capacity, workCenter, periods[t]) - loadAt(periods[t]) >= hoursOf(item))
      if (to === undefined) continue
      moves.push({ itemId: item.id, order: item.order, hours: hoursOf(item), from: p, to: periods[to] })
      item.period = periods[to]
      over -= hoursOf(item)
    }
  }
  return { moves, items: work }
}

export interface LoadSummary {
  load: number
  capacity: number
  overloadedPeriods: number
  overload: number
  /** 最高的利用率 */
  peak: number | null
}

export function summarizeLoad(loads: PeriodLoad[]): LoadSummary {
  const utils = loads.map((l) => l.utilization).filter((u): u is number => u !== null)
  return {
    load: loads.reduce((s, l) => s + l.load, 0),
    capacity: loads.reduce((s, l) => s + l.capacity, 0),
    overloadedPeriods: loads.filter((l) => l.overload > 0).length,
    overload: loads.reduce((s, l) => s + l.overload, 0),
    peak: utils.length ? Math.max(...utils) : null,
  }
}
