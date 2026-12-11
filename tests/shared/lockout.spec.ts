import { describe, expect, it } from 'vitest'
import { activeLocks, checkLock, checkUnlock, currentSession, lockoutState, type EnergyPoint, type LockoutEntry } from '@/components/library/shared/lockout'

const points: EnergyPoint[] = [
  { id: 'E1', name: 'Main breaker', type: 'electrical' },
  { id: 'A1', name: 'Air valve', type: 'pneumatic' },
]
let n = 0
const lock = (point: string, person: string, at: number, lockId = person): LockoutEntry => ({ id: `l${++n}`, type: 'lock', point, person, lock: lockId, at })
const unlock = (point: string, person: string, at: number): LockoutEntry => ({ id: `u${++n}`, type: 'unlock', point, person, lock: person, at })
const verify = (at: number): LockoutEntry => ({ id: `v${++n}`, type: 'verify', person: 'X', at })

describe('lockout', () => {
  it('replays locks and unlocks', () => {
    const e = [lock('E1', 'Amy', 1), lock('E1', 'Ben', 2), unlock('E1', 'amy', 3)]
    expect(activeLocks(e).map((l) => l.person)).toEqual(['Ben'])
  })

  it('walks through locking, locked, safe, unlocking and idle', () => {
    let e: LockoutEntry[] = [lock('E1', 'Amy', 1)]
    expect(lockoutState(points, e).phase).toBe('locking')
    e = [...e, lock('A1', 'Amy', 2), lock('E1', 'Ben', 3)]
    const s = lockoutState(points, e)
    expect(s.phase).toBe('locking')
    expect(s.missing).toEqual({ Ben: ['A1'] })
    // perPerson=false 時每個點有鎖即可
    expect(lockoutState(points, e, false).phase).toBe('locked')
    e = [...e, lock('A1', 'Ben', 4)]
    expect(lockoutState(points, e).phase).toBe('locked')
    e = [...e, verify(5)]
    expect(lockoutState(points, e).phase).toBe('safe')
    expect(lockoutState(points, e).verify?.at).toBe(5)
    e = [...e, unlock('E1', 'Amy', 6)]
    expect(lockoutState(points, e).phase).toBe('unlocking')
    e = [...e, unlock('A1', 'Amy', 7), unlock('E1', 'Ben', 8), unlock('A1', 'Ben', 9)]
    expect(lockoutState(points, e).phase).toBe('idle')
    // 新的一輪：舊的確認與解鎖不算
    e = [...e, lock('E1', 'Cy', 10), lock('A1', 'Cy', 11)]
    expect(currentSession(e).map((x) => x.at)).toEqual([10, 11])
    expect(lockoutState(points, e).phase).toBe('locked')
  })

  it('invalidates verification when a lock is added afterwards', () => {
    const e = [lock('E1', 'Amy', 1), lock('A1', 'Amy', 2), verify(3), lock('E1', 'Ben', 4), lock('A1', 'Ben', 5)]
    expect(lockoutState(points, e).phase).toBe('locked')
  })

  it('checks lock and unlock rules', () => {
    const e = [lock('E1', 'Amy', 1, 'LK-07')]
    expect(checkLock(points, e, 'Z9', 'Amy', 'LK-01')).toBe('point')
    expect(checkLock(points, e, 'E1', 'amy', 'LK-08')).toBe('already')
    expect(checkLock(points, e, 'A1', 'Ben', 'lk-07')).toBe('lockInUse')
    expect(checkLock(points, e, 'A1', 'Ben', 'Ben')).toBeNull()
    expect(checkUnlock(e, 'A1', 'Amy')).toBe('notLocked')
    expect(checkUnlock(e, 'E1', 'Ben')).toBe('notOwner')
    expect(checkUnlock(e, 'E1', 'AMY')).toBeNull()
  })
})
