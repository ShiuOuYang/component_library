/**
 * 局限空間進出管制：進入前要有監視人、氣體測定合格且未逾時、人數未滿；記錄進出、監視人交接與氣體測定。
 */
import { gasInRange, type GasLimit } from './workPermit'

export interface CsSpace {
  id: string
  name: string
  /** 同時在內人數上限 */
  maxEntrants: number
  /** 氣體測定有效分鐘數，逾時要重測 */
  gasMinutes: number
  gases: GasLimit[]
}

export interface CsPerson {
  id: string
  name: string
  /** 受過進入訓練（預設 true） */
  canEnter?: boolean
  /** 可擔任監視人 */
  canAttend?: boolean
}

/** 進入、離開、氣體測定、監視人交接（person 為空字串表示監視人離開） */
export type CsEntryKind = 'in' | 'out' | 'gas' | 'attendant'

export interface CsEntry {
  id: string
  at: number
  kind: CsEntryKind
  person?: string
  values?: Record<string, number>
  by?: string
}

export type CsGasState = 'none' | 'ok' | 'stale' | 'bad'

export type CsRejectKind =
  | 'unknownPerson'
  | 'notQualified'
  | 'alreadyInside'
  | 'notInside'
  | 'noAttendant'
  | 'isAttendant'
  | 'notAttendant'
  | 'full'
  | 'noGas'
  | 'gasStale'
  | 'gasBad'
  | 'gasIncomplete'
  | 'peopleInside'

const MIN = 60_000
const norm = (s: string) => s.trim().toUpperCase()

export function findCsPerson(people: readonly CsPerson[], code: string): CsPerson | null {
  const c = norm(code)
  return people.find((p) => norm(p.id) === c) ?? null
}

/** 目前在內的人與進入時間（依進入先後） */
export function csInside(log: readonly CsEntry[]): { person: string; since: number }[] {
  const map = new Map<string, number>()
  for (const e of [...log].sort((a, b) => a.at - b.at)) {
    if (!e.person) continue
    if (e.kind === 'in') map.set(e.person, e.at)
    else if (e.kind === 'out') map.delete(e.person)
  }
  return [...map].map(([person, since]) => ({ person, since })).sort((a, b) => a.since - b.since)
}

/** 目前的監視人 */
export function csAttendant(log: readonly CsEntry[]): string | null {
  let last: CsEntry | null = null
  for (const e of log) if (e.kind === 'attendant' && (!last || e.at >= last.at)) last = e
  return last?.person || null
}

export function csLastGas(log: readonly CsEntry[]): CsEntry | null {
  let last: CsEntry | null = null
  for (const e of log) if (e.kind === 'gas' && (!last || e.at >= last.at)) last = e
  return last
}

/** 超出範圍或沒填的氣體 id */
export function csGasFailures(gases: readonly GasLimit[], values: Record<string, number> = {}): string[] {
  return gases.filter((g) => typeof values[g.id] !== 'number' || !Number.isFinite(values[g.id]) || !gasInRange(g, values[g.id])).map((g) => g.id)
}

export function csGasState(space: CsSpace, log: readonly CsEntry[], now = Date.now()): CsGasState {
  const last = csLastGas(log)
  if (!last) return 'none'
  if (csGasFailures(space.gases, last.values).length) return 'bad'
  return now - last.at > space.gasMinutes * MIN ? 'stale' : 'ok'
}

/** 進入前檢查 */
export function checkCsEntry(space: CsSpace, people: readonly CsPerson[], log: readonly CsEntry[], code: string, now = Date.now()): CsRejectKind | null {
  const p = findCsPerson(people, code)
  if (!p) return 'unknownPerson'
  if (p.canEnter === false) return 'notQualified'
  const inside = csInside(log)
  if (inside.some((i) => i.person === p.id)) return 'alreadyInside'
  const attendant = csAttendant(log)
  if (!attendant) return 'noAttendant'
  if (attendant === p.id) return 'isAttendant'
  const gas = csGasState(space, log, now)
  if (gas === 'none') return 'noGas'
  if (gas === 'bad') return 'gasBad'
  if (gas === 'stale') return 'gasStale'
  if (inside.length >= space.maxEntrants) return 'full'
  return null
}

/** 指派或交接監視人；傳 null 表示監視人離開 */
export function checkCsAttendant(people: readonly CsPerson[], log: readonly CsEntry[], code: string | null): CsRejectKind | null {
  const inside = csInside(log)
  if (code === null) return inside.length ? 'peopleInside' : null
  const p = findCsPerson(people, code)
  if (!p) return 'unknownPerson'
  if (!p.canAttend) return 'notAttendant'
  if (inside.some((i) => i.person === p.id)) return 'alreadyInside'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個紀錄編號：CSE-年月日-流水號 */
export function nextCsEntryId(log: readonly CsEntry[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `CSE-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const e of log) if (e.id.startsWith(prefix)) n = Math.max(n, Number(e.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
