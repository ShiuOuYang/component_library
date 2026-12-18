/**
 * 壓力容器、鍋爐與安全閥定期檢查：依各設備的檢查週期算出下次到期日，
 * 標示即將到期與逾期；不合格的設備在複檢合格前列為停用。
 */

export const PRESSURE_KINDS = ['vessel', 'boiler', 'valve', 'gauge'] as const
export type PressureKind = (typeof PRESSURE_KINDS)[number]

export interface PressureItem {
  id: string
  /** 設備編號／銘牌號 */
  tag: string
  name: string
  kind: PressureKind
  location?: string
  /** 檢查週期（天） */
  interval: number
  /** 最近一次檢查時間 */
  lastAt?: number
  lastResult?: PressureResult
}

export type PressureResult = 'pass' | 'conditional' | 'fail'

export interface PressureInspection {
  id: string
  item: string
  at: number
  result: PressureResult
  note?: string
  by?: string
}

export type PressureState = 'ok' | 'soon' | 'overdue' | 'failed' | 'new'

const DAY = 86_400_000

export function pressureDue(item: PressureItem): number | null {
  return item.lastAt === undefined ? null : item.lastAt + item.interval * DAY
}

/** 剩餘天數（無條件進位；逾期為負） */
export function pressureDaysLeft(item: PressureItem, now = Date.now()): number | null {
  const due = pressureDue(item)
  return due === null ? null : Math.ceil((due - now) / DAY)
}

/** 不合格優先，其次從未檢查、逾期、即將到期 */
export function pressureState(item: PressureItem, now = Date.now(), soonDays = 30): PressureState {
  if (item.lastResult === 'fail') return 'failed'
  const left = pressureDaysLeft(item, now)
  if (left === null) return 'new'
  if (left < 0) return 'overdue'
  return left <= soonDays ? 'soon' : 'ok'
}

const RANK: Record<PressureState, number> = { failed: 0, overdue: 1, new: 2, soon: 3, ok: 4 }

/** 依急迫程度排序：狀態，再依剩餘天數 */
export function sortPressureItems(items: readonly PressureItem[], now = Date.now(), soonDays = 30): PressureItem[] {
  return [...items].sort((a, b) => {
    const d = RANK[pressureState(a, now, soonDays)] - RANK[pressureState(b, now, soonDays)]
    if (d) return d
    return (pressureDaysLeft(a, now) ?? -Infinity) - (pressureDaysLeft(b, now) ?? -Infinity) || a.tag.localeCompare(b.tag)
  })
}

export function nextPressureId(records: readonly PressureInspection[], at = Date.now()): string {
  const d = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  const prefix = `PV-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}

export type PressureRejectKind = 'notFound' | 'noNote'
