/**
 * 用電負載（需量）分析：15 分鐘需量（kW）、時間電價（TOU）時段、契約容量。
 *
 * - 每個區間的用電量 kWh = kW × 區間分鐘 / 60
 * - 最高需量：區間 kW 的最大值；負載率 = 平均需量 / 最高需量
 * - 超約：區間 kW 大於契約容量
 * - 時段：依星期與時刻（小時，可含小數）找出第一個符合的時段；都不符合時歸到最後一個時段（通常是離峰）
 */

export interface EnergyInterval {
  /** 區間開始時間 */
  t: Date | string | number
  /** 該區間的平均需量（kW） */
  kw: number
}

export interface TouPeriod {
  key: string
  /** 顯示名稱（沒給時用語系或 key） */
  label?: string
  /** 電價（每度） */
  rate: number
  /** 時刻區間 [起, 訖)，小時，例如 [16, 22] */
  ranges: [number, number][]
  /** 適用的星期（0 = 星期日）；沒給時每天都適用 */
  weekdays?: number[]
}

const WEEKDAYS = [1, 2, 3, 4, 5]

/** 預設時間電價（三段式，示意用）：平日 16–22 尖峰，9–16 與 22–24 半尖峰，其餘離峰 */
export const DEFAULT_TOU: TouPeriod[] = [
  { key: 'peak', rate: 6.2, ranges: [[16, 22]], weekdays: WEEKDAYS },
  { key: 'mid', rate: 4.1, ranges: [[9, 16], [22, 24]], weekdays: WEEKDAYS },
  { key: 'off', rate: 1.9, ranges: [[0, 24]] },
]

export function toDate(t: EnergyInterval['t']): Date {
  return t instanceof Date ? t : new Date(t)
}

const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600

/** 這個時間點屬於哪一個時段 */
export function touPeriodAt(t: EnergyInterval['t'], periods: TouPeriod[] = DEFAULT_TOU): TouPeriod | null {
  if (!periods.length) return null
  const d = toDate(t)
  const h = hourOf(d)
  const day = d.getDay()
  return periods.find((p) => (!p.weekdays || p.weekdays.includes(day)) && p.ranges.some(([a, b]) => h >= a && h < b)) ?? periods[periods.length - 1]
}

export interface DemandStats {
  kwh: number
  maxKw: number
  /** 最高需量出現的區間索引；沒有資料時為 -1 */
  maxIndex: number
  avgKw: number
  /** 平均需量 / 最高需量；最高需量為 0 時為 0 */
  loadFactor: number
}

export function demandStats(data: EnergyInterval[], intervalMinutes = 15): DemandStats {
  const valid = data.map((d, i) => ({ kw: d.kw, i })).filter((d) => Number.isFinite(d.kw))
  if (!valid.length) return { kwh: 0, maxKw: 0, maxIndex: -1, avgKw: 0, loadFactor: 0 }
  let max = valid[0]
  let sum = 0
  for (const d of valid) {
    sum += d.kw
    if (d.kw > max.kw) max = d
  }
  const avgKw = sum / valid.length
  return { kwh: (sum * intervalMinutes) / 60, maxKw: max.kw, maxIndex: max.i, avgKw, loadFactor: max.kw > 0 ? avgKw / max.kw : 0 }
}

export interface TouCostRow {
  key: string
  label: string
  rate: number
  kwh: number
  cost: number
  /** 該時段的最高需量 */
  maxKw: number
}

export interface TouCost {
  periods: TouCostRow[]
  kwh: number
  cost: number
}

export function touCost(data: EnergyInterval[], periods: TouPeriod[] = DEFAULT_TOU, intervalMinutes = 15): TouCost {
  const rows = new Map<string, TouCostRow>(periods.map((p) => [p.key, { key: p.key, label: p.label ?? p.key, rate: p.rate, kwh: 0, cost: 0, maxKw: 0 }]))
  for (const d of data) {
    if (!Number.isFinite(d.kw)) continue
    const p = touPeriodAt(d.t, periods)
    if (!p) continue
    const r = rows.get(p.key)!
    const kwh = (d.kw * intervalMinutes) / 60
    r.kwh += kwh
    r.cost += kwh * p.rate
    r.maxKw = Math.max(r.maxKw, d.kw)
  }
  const list = [...rows.values()]
  return { periods: list, kwh: list.reduce((s, r) => s + r.kwh, 0), cost: list.reduce((s, r) => s + r.cost, 0) }
}

export interface OverContract {
  /** 超約的區間索引 */
  indices: number[]
  count: number
  /** 超約區間中的最高需量；沒有超約時為 null */
  maxKw: number | null
  /** 最多超出多少 kW */
  maxExcess: number
}

export function overContract(data: EnergyInterval[], contractKw: number | null | undefined): OverContract {
  if (contractKw == null || !Number.isFinite(contractKw)) return { indices: [], count: 0, maxKw: null, maxExcess: 0 }
  const indices = data.flatMap((d, i) => (Number.isFinite(d.kw) && d.kw > contractKw ? [i] : []))
  const maxKw = indices.length ? Math.max(...indices.map((i) => data[i].kw)) : null
  return { indices, count: indices.length, maxKw, maxExcess: maxKw === null ? 0 : maxKw - contractKw }
}

/** 本地日期的鍵（YYYY-MM-DD） */
export function dayKey(t: EnergyInterval['t']): string {
  const d = toDate(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export interface EnergyDay {
  key: string
  /** 當天第一筆的時間 */
  date: Date
  /** 依時刻排列的點（hour = 當天的小時，可含小數） */
  points: { hour: number; kw: number; index: number }[]
}

/** 依日期分組（每日疊圖用） */
export function splitByDay(data: EnergyInterval[]): EnergyDay[] {
  const days = new Map<string, EnergyDay>()
  data.forEach((d, index) => {
    const date = toDate(d.t)
    const key = dayKey(date)
    if (!days.has(key)) days.set(key, { key, date, points: [] })
    days.get(key)!.points.push({ hour: hourOf(date), kw: d.kw, index })
  })
  return [...days.values()]
}
