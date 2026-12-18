/**
 * 輪休頂班：作業員輪流休息，休息時要有會那一站的頂班員頂上；同一班每人休一次，逾時回崗要提醒。
 */

export interface BrStation {
  id: string
  name: string
}

export interface BrPerson {
  id: string
  name: string
  /** 固定站別；頂班員沒有 */
  station?: string
  /** 頂班員會做的站別 */
  canCover?: string[]
}

export interface BrEntry {
  id: string
  at: number
  kind: 'out' | 'back'
  person: string
  /** 休息時由誰頂班 */
  reliever?: string
  by?: string
}

export interface BrBreak {
  person: string
  station: string
  reliever: string
  since: number
}

export type BrStationState = 'working' | 'onBreak' | 'overdue' | 'done'

export type BrRejectKind = 'unknownPerson' | 'noStation' | 'onBreak' | 'hadBreak' | 'notOnBreak' | 'noReliever' | 'relieverBusy' | 'relieverNotQualified'

const MIN = 60_000
const norm = (s: string) => s.trim().toUpperCase()

export function findBrPerson(people: readonly BrPerson[], code: string): BrPerson | null {
  const c = norm(code)
  return people.find((p) => norm(p.id) === c) ?? null
}

const inShift = (log: readonly BrEntry[], shiftStart: number) => [...log].filter((e) => e.at >= shiftStart).sort((a, b) => a.at - b.at)

/** 目前休息中的人 */
export function brOnBreak(people: readonly BrPerson[], log: readonly BrEntry[], shiftStart = 0): BrBreak[] {
  const map = new Map<string, BrBreak>()
  for (const e of inShift(log, shiftStart)) {
    if (e.kind === 'out') {
      const p = people.find((x) => x.id === e.person)
      map.set(e.person, { person: e.person, station: p?.station ?? '', reliever: e.reliever ?? '', since: e.at })
    } else map.delete(e.person)
  }
  return [...map.values()]
}

/** 這一班已經休完的人 */
export function brTaken(log: readonly BrEntry[], shiftStart = 0): Set<string> {
  return new Set(inShift(log, shiftStart).filter((e) => e.kind === 'back').map((e) => e.person))
}

/** 會做這一站、目前沒在頂班的頂班員（有固定站別的作業員不頂班，免得自己那一站沒人） */
export function brAvailableRelievers(people: readonly BrPerson[], log: readonly BrEntry[], station: string, shiftStart = 0): BrPerson[] {
  const busy = new Set(brOnBreak(people, log, shiftStart).map((b) => b.reliever))
  return people.filter((p) => !p.station && !busy.has(p.id) && !!p.canCover?.includes(station))
}

export function brStationState(person: BrPerson, people: readonly BrPerson[], log: readonly BrEntry[], now = Date.now(), breakMinutes = 30, shiftStart = 0): BrStationState {
  const b = brOnBreak(people, log, shiftStart).find((x) => x.person === person.id)
  if (b) return now - b.since > breakMinutes * MIN ? 'overdue' : 'onBreak'
  return brTaken(log, shiftStart).has(person.id) ? 'done' : 'working'
}

/** 送去休息前的檢查；reliever 不給時不檢查頂班員 */
export function checkBrOut(people: readonly BrPerson[], log: readonly BrEntry[], code: string, reliever: string | undefined, shiftStart = 0): BrRejectKind | null {
  const p = findBrPerson(people, code)
  if (!p) return 'unknownPerson'
  if (!p.station) return 'noStation'
  const breaks = brOnBreak(people, log, shiftStart)
  if (breaks.some((b) => b.person === p.id)) return 'onBreak'
  if (brTaken(log, shiftStart).has(p.id)) return 'hadBreak'
  if (reliever === undefined) return brAvailableRelievers(people, log, p.station, shiftStart).length ? null : 'noReliever'
  const r = findBrPerson(people, reliever)
  if (!r) return 'unknownPerson'
  if (breaks.some((b) => b.person === r.id || b.reliever === r.id)) return 'relieverBusy'
  if (r.station || !r.canCover?.includes(p.station)) return 'relieverNotQualified'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個紀錄編號：BR-年月日-流水號 */
export function nextBrId(log: readonly BrEntry[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `BR-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const e of log) if (e.id.startsWith(prefix)) n = Math.max(n, Number(e.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
