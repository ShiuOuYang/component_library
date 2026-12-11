/**
 * lockout - 上鎖掛牌（LOTO，ChptLockout 使用，也可在後端做同樣的檢查）
 *
 * 設備維修、清潔前要隔離每個能源點（電、氣、油壓、彈簧…）：
 * 每位作業人員在每個能源點掛上自己的鎖，全部上鎖後試啟動確認零能量才能作業；
 * 完工後每人只能解自己的鎖，全部解鎖後設備才能復機。
 */

export type EnergyType = 'electrical' | 'pneumatic' | 'hydraulic' | 'mechanical' | 'thermal' | 'chemical' | 'other'

export interface EnergyPoint {
  id: string
  /** 顯示名稱，例如「主電源 MCB-3」 */
  name: string
  type?: EnergyType
  /** 隔離方式提示，例如「關斷並上鎖，按啟動鈕確認不動作」 */
  hint?: string
}

export interface LockoutLock {
  id: string
  type: 'lock' | 'unlock'
  /** 能源點 id */
  point: string
  /** 作業人員 */
  person: string
  /** 鎖具編號 */
  lock: string
  /** epoch ms */
  at: number
}

export interface LockoutVerify {
  id: string
  type: 'verify'
  /** 確認的人 */
  person: string
  at: number
}

export type LockoutEntry = LockoutLock | LockoutVerify

export interface ActiveLock {
  point: string
  person: string
  lock: string
  at: number
}

/** idle：沒有鎖；locking：還有點或人沒上鎖；locked：全部上鎖、還沒確認零能量；safe：可以作業；unlocking：確認過後開始解鎖 */
export type LockoutPhase = 'idle' | 'locking' | 'locked' | 'safe' | 'unlocking'

export interface LockoutState {
  phase: LockoutPhase
  active: ActiveLock[]
  /** 有掛鎖的人 */
  persons: string[]
  /** 每個能源點目前的鎖 */
  byPoint: Record<string, ActiveLock[]>
  /** 每個人還沒上鎖的能源點（perPerson 時） */
  missing: Record<string, string[]>
  /** 有效的零能量確認 */
  verify: LockoutVerify | null
}

export type LockoutRejectKind = 'point' | 'already' | 'lockInUse' | 'notLocked' | 'notOwner' | 'notReady'

const same = (a: string, b: string): boolean => a.trim().toUpperCase() === b.trim().toUpperCase()

/** 目前掛著的鎖（依紀錄順序重播） */
export function activeLocks(entries: readonly LockoutEntry[]): ActiveLock[] {
  let list: ActiveLock[] = []
  for (const e of [...entries].sort((a, b) => a.at - b.at)) {
    if (e.type === 'lock') list.push({ point: e.point, person: e.person, lock: e.lock, at: e.at })
    else if (e.type === 'unlock') list = list.filter((l) => !(l.point === e.point && same(l.person, e.person)))
  }
  return list
}

/** 這一輪的紀錄：最後一次全部解鎖之後（依時間排序） */
export function currentSession(entries: readonly LockoutEntry[]): LockoutEntry[] {
  const sorted = [...entries].sort((a, b) => a.at - b.at)
  let start = 0
  let open = 0
  const held = new Set<string>()
  sorted.forEach((e, i) => {
    const key = (x: { point: string; person: string }) => `${x.point}\u0000${x.person.trim().toUpperCase()}`
    if (e.type === 'lock') held.add(key(e))
    else if (e.type === 'unlock') held.delete(key(e))
    if (e.type !== 'verify' && held.size === 0 && open > 0) start = i + 1
    open = held.size
  })
  return sorted.slice(start)
}

/**
 * 狀態。perPerson（預設 true）：每個掛鎖的人都要鎖住每個能源點；false 時每個點至少一把鎖即可。
 * 零能量確認要在最後一次上鎖之後才有效。
 */
export function lockoutState(points: readonly EnergyPoint[], entries: readonly LockoutEntry[], perPerson = true): LockoutState {
  const active = activeLocks(entries)
  const persons: string[] = []
  for (const l of active) if (!persons.some((p) => same(p, l.person))) persons.push(l.person)
  const byPoint: Record<string, ActiveLock[]> = {}
  for (const p of points) byPoint[p.id] = active.filter((l) => l.point === p.id)
  const missing: Record<string, string[]> = {}
  if (perPerson) {
    for (const person of persons) {
      const m = points.filter((p) => !byPoint[p.id]!.some((l) => same(l.person, person))).map((p) => p.id)
      if (m.length) missing[person] = m
    }
  }
  const allPoints = points.length > 0 && points.every((p) => byPoint[p.id]!.length > 0)
  const complete = allPoints && Object.keys(missing).length === 0
  // 只看這一輪（最後一次全部解鎖之後）的紀錄
  const sorted = currentSession(entries)
  const locks = sorted.filter((e) => e.type === 'lock')
  const lastLock = locks[locks.length - 1]
  const verifies = sorted.filter((e): e is LockoutVerify => e.type === 'verify')
  const lastVerify = verifies[verifies.length - 1] ?? null
  const verify = lastVerify && lastLock && lastVerify.at >= lastLock.at && active.length ? lastVerify : null
  const unlockedSinceVerify = !!lastVerify && sorted.some((e) => e.type === 'unlock' && e.at >= lastVerify.at)
  let phase: LockoutPhase
  if (!active.length) phase = 'idle'
  else if (unlockedSinceVerify) phase = 'unlocking'
  else if (!complete) phase = 'locking'
  else phase = verify ? 'safe' : 'locked'
  return { phase, active, persons, byPoint, missing, verify: phase === 'safe' ? verify : null }
}

/** 上鎖前的檢查 */
export function checkLock(points: readonly EnergyPoint[], entries: readonly LockoutEntry[], point: string, person: string, lock: string): LockoutRejectKind | null {
  if (!points.some((p) => p.id === point)) return 'point'
  const active = activeLocks(entries)
  if (active.some((l) => l.point === point && same(l.person, person))) return 'already'
  if (active.some((l) => same(l.lock, lock) && !(same(l.person, person) && l.point === point))) {
    // 同一把鎖不能同時鎖兩個地方（鎖具編號等於人名時視為個人鎖，不檢查）
    if (!same(lock, person)) return 'lockInUse'
  }
  return null
}

/** 解鎖前的檢查：只能解自己的鎖 */
export function checkUnlock(entries: readonly LockoutEntry[], point: string, person: string): LockoutRejectKind | null {
  const here = activeLocks(entries).filter((l) => l.point === point)
  if (!here.length) return 'notLocked'
  if (!here.some((l) => same(l.person, person))) return 'notOwner'
  return null
}
