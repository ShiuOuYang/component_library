/**
 * 壓縮空氣洩漏成本：以等效孔徑與管路壓力估算洩漏的自由空氣量，再換算空壓機耗電與每年成本。
 * 流量用理想氣體孔口公式（20 °C、1 atm 自由空氣），流量係數 cd 預設 0.65；
 * 耗電 = 流量 m³/min × 比功率 kW/(m³/min)，每年成本 = 耗電 × 年運轉時數 × 電價。
 */

export interface AirLeakSettings {
  /** 管路壓力 bar（錶壓） */
  pressure: number
  /** 空壓機比功率 kW/(m³/min) */
  specificPower: number
  /** 年運轉時數 */
  hours: number
  /** 電價（每 kWh） */
  price: number
  /** 孔口流量係數 */
  cd?: number
}

export const AIR_LEAK_DEFAULTS: AirLeakSettings = { pressure: 7, specificPower: 6.5, hours: 8000, price: 3.5, cd: 0.65 }

export interface AirLeak {
  id: string
  /** 吊牌編號 */
  tag: string
  location: string
  /** 等效孔徑 mm */
  diameter: number
  /** 該處壓力 bar（未填用設定值） */
  pressure?: number
  foundAt: number
  fixedAt?: number
  by?: string
}

const PA = 101_325
const T0 = 293.15
const R = 287.05
const K = 1.4
const RHO = PA / (R * T0)
/** 臨界壓力比 */
const CRIT = (2 / (K + 1)) ** (K / (K - 1))

/** 洩漏流量（自由空氣 L/min），四捨五入到 0.1 */
export function airLeakFlow(diameter: number, pressureBarG: number, cd = AIR_LEAK_DEFAULTS.cd ?? 0.65): number {
  if (diameter <= 0 || pressureBarG <= 0) return 0
  const area = (Math.PI * (diameter / 1000) ** 2) / 4
  const p0 = pressureBarG * 1e5 + PA
  const ratio = PA / p0
  const psi =
    ratio <= CRIT
      ? Math.sqrt(K / R) * (2 / (K + 1)) ** ((K + 1) / (2 * (K - 1)))
      : Math.sqrt(((2 * K) / ((K - 1) * R)) * (ratio ** (2 / K) - ratio ** ((K + 1) / K)))
  const mass = (cd * area * p0 * psi) / Math.sqrt(T0)
  return Math.round((mass / RHO) * 60_000 * 10) / 10
}

export interface AirLeakCost {
  /** 流量 L/min */
  flow: number
  /** 耗電 kW */
  kw: number
  /** 每年耗電 kWh */
  kwh: number
  /** 每年成本 */
  cost: number
}

/** 由流量換算耗電與成本 */
export function airLeakCost(flow: number, s: AirLeakSettings): AirLeakCost {
  const kw = (flow / 1000) * s.specificPower
  const kwh = kw * s.hours
  return { flow, kw: Math.round(kw * 100) / 100, kwh: Math.round(kwh), cost: Math.round(kwh * s.price) }
}

/** 單一洩漏的成本 */
export function airLeakOf(leak: Pick<AirLeak, 'diameter' | 'pressure'>, s: AirLeakSettings): AirLeakCost {
  return airLeakCost(airLeakFlow(leak.diameter, leak.pressure ?? s.pressure, s.cd), s)
}

export interface AirLeakTotals {
  open: AirLeakCost & { count: number }
  fixed: AirLeakCost & { count: number }
}

/** 未修與已修的合計 */
export function airLeakTotals(leaks: readonly AirLeak[], s: AirLeakSettings): AirLeakTotals {
  const sum = (xs: readonly AirLeak[]) => {
    const flow = Math.round(xs.reduce((a, l) => a + airLeakFlow(l.diameter, l.pressure ?? s.pressure, s.cd), 0) * 10) / 10
    return { count: xs.length, ...airLeakCost(flow, s) }
  }
  return { open: sum(leaks.filter((l) => l.fixedAt === undefined)), fixed: sum(leaks.filter((l) => l.fixedAt !== undefined)) }
}

export type AirLeakRejectKind = 'noLocation' | 'noSize' | 'notFound' | 'alreadyFixed'

/** 新增前檢查 */
export function checkAirLeak(input: { location?: string; diameter?: number | null }): 'noLocation' | 'noSize' | null {
  if (!input.location?.trim()) return 'noLocation'
  if (typeof input.diameter !== 'number' || !Number.isFinite(input.diameter) || input.diameter <= 0) return 'noSize'
  return null
}

/** 下一個吊牌編號：AL-流水號 */
export function nextAirLeakTag(leaks: readonly AirLeak[], prefix = 'AL-'): string {
  let n = 0
  for (const l of leaks) if (l.tag.startsWith(prefix)) n = Math.max(n, Number(l.tag.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
