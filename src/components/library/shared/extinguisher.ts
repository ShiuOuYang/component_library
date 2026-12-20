/**
 * 滅火器檢查：每月目視檢查、年度保養與定期水壓測試（年限依類型，預設參考 NFPA 10，可依法規調整）。
 */

export type ExtType = 'abc' | 'co2' | 'water' | 'foam'
export const EXT_TYPES: readonly ExtType[] = ['abc', 'co2', 'water', 'foam']

/** 各類型水壓測試間隔（年） */
export const EXT_HYDRO_YEARS: Readonly<Record<ExtType, number>> = { abc: 12, co2: 5, water: 5, foam: 5 }

/** 每月檢查項目；CO2 沒有壓力錶，改為秤重 */
export type ExtCheckItem = 'gauge' | 'pin' | 'hose' | 'access' | 'label' | 'body'
export const EXT_CHECK_ITEMS: readonly ExtCheckItem[] = ['gauge', 'pin', 'hose', 'access', 'label', 'body']

export interface ExtUnit {
  id: string
  /** 設置位置 */
  location: string
  type: ExtType
  /** 容量標示，例如 10P、5 kg */
  size?: string
  /** 製造日期 ms */
  madeAt: number
  lastMonthly?: number
  lastAnnual?: number
  /** 上次水壓測試；沒做過以製造日期起算 */
  lastHydro?: number
  /** 不合格停用中 */
  outOfService?: boolean
}

export interface ExtDue {
  monthly: number
  annual: number
  hydro: number
}

const DAY = 86_400_000

/** 各項目距到期的天數（負數為逾期）；從未做過月檢或年度保養視為已到期 */
export function extDue(unit: ExtUnit, now = Date.now(), hydroYears: Readonly<Record<ExtType, number>> = EXT_HYDRO_YEARS): ExtDue {
  const left = (from: number | undefined, days: number) => (from === undefined ? 0 : Math.floor((from + days * DAY - now) / DAY))
  const hydroFrom = unit.lastHydro ?? unit.madeAt
  const hydroDue = new Date(hydroFrom)
  hydroDue.setFullYear(hydroDue.getFullYear() + hydroYears[unit.type])
  return {
    monthly: left(unit.lastMonthly, 30),
    annual: left(unit.lastAnnual, 365),
    hydro: Math.floor((hydroDue.getTime() - now) / DAY),
  }
}

export type ExtState = 'out' | 'overdue' | 'soon' | 'ok'

/** 狀態：停用、任一項逾期、任一項在 soonDays 內到期、正常 */
export function extState(unit: ExtUnit, now = Date.now(), soonDays = 5, hydroYears: Readonly<Record<ExtType, number>> = EXT_HYDRO_YEARS): ExtState {
  if (unit.outOfService) return 'out'
  const d = extDue(unit, now, hydroYears)
  const min = Math.min(d.monthly, d.annual, d.hydro)
  if (min <= 0) return 'overdue'
  return min <= soonDays ? 'soon' : 'ok'
}

const ORDER: Record<ExtState, number> = { out: 0, overdue: 1, soon: 2, ok: 3 }
/** 依急迫程度排序，同狀態依位置 */
export function sortExtinguishers(units: readonly ExtUnit[], now = Date.now(), soonDays = 5, hydroYears: Readonly<Record<ExtType, number>> = EXT_HYDRO_YEARS): ExtUnit[] {
  return units
    .map((u) => ({ u, s: ORDER[extState(u, now, soonDays, hydroYears)] }))
    .sort((a, b) => a.s - b.s || a.u.location.localeCompare(b.u.location))
    .map((x) => x.u)
}

export interface ExtRecord {
  id: string
  unit: string
  at: number
  kind: 'monthly' | 'annual' | 'hydro' | 'replace'
  /** 月檢各項結果 */
  items?: Partial<Record<ExtCheckItem, boolean>>
  pass: boolean
  note?: string
  by?: string
}

/** 下一個紀錄編號 EX-YYMMDD-NNN */
export function nextExtRecordId(records: readonly { id: string }[], now = Date.now()): string {
  const d = new Date(now)
  const p = (n: number) => String(n).padStart(2, '0')
  const prefix = `EX-${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}${p(d.getDate())}-`
  const max = records.reduce((m, r) => (r.id.startsWith(prefix) ? Math.max(m, Number(r.id.slice(prefix.length)) || 0) : m), 0)
  return prefix + String(max + 1).padStart(3, '0')
}

export type ExtRejectKind = 'notFound' | 'outOfService' | 'noNote'
