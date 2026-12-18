import { describe, expect, it } from 'vitest'
import { checkFwClose, checkFwStart, fwNextDue, fwState, fwWindowCount, fwWindows, nextFwId, type FwWatch } from '@/components/library/shared/fireWatch'

const T0 = new Date(2026, 11, 18, 14, 0).getTime()
const M = 60_000
const w = (checks: number[], extra: Partial<FwWatch> = {}): FwWatch => ({ id: 'FW-1', location: 'B2', watcher: 'A', startedAt: T0, checks: checks.map((m) => ({ at: T0 + m * M })), restarts: 0, ...extra })

describe('fireWatch', () => {
  it('splits the watch into check windows', () => {
    expect(fwWindowCount()).toBe(4)
    expect(fwWindowCount({ duration: 50, interval: 15 })).toBe(4)
    expect(fwWindows(w([5, 20]), T0 + 32 * M)).toEqual(['done', 'done', 'open', 'pending'])
    expect(fwWindows(w([5, 20]), T0 + 48 * M)).toEqual(['done', 'done', 'missed', 'open'])
    expect(fwWindows(w([16]), T0 + 20 * M)).toEqual(['done', 'open', 'pending', 'pending'])
    expect(fwWindows(w([5, 10]), T0 + 20 * M)).toEqual(['done', 'open', 'pending', 'pending'])
  })

  it('finds the next due time and checks closing', () => {
    expect(fwNextDue(w([5, 20]), T0 + 32 * M)).toBe(T0 + 45 * M)
    expect(fwNextDue(w([5, 20, 35, 50]), T0 + 55 * M)).toBeNull()
    expect(checkFwClose(w([5, 20, 35, 50]), T0 + 59 * M)).toBe('notElapsed')
    expect(checkFwClose(w([5, 20, 50]), T0 + 60 * M)).toBe('checksMissing')
    expect(checkFwClose(w([5, 20, 35, 50]), T0 + 60 * M)).toBeNull()
    expect(checkFwClose(w([5, 20, 35, 50], { alarm: { at: T0, note: '' } }), T0 + 60 * M)).toBe('alarmOpen')
    expect(checkFwClose(w([], { closedAt: T0 }), T0)).toBe('closed')
  })

  it('reports the state, checks the start and numbers watches', () => {
    expect(fwState(w([5]), T0 + 20 * M)).toBe('watching')
    expect(fwState(w([]), T0 + 18 * M)).toBe('checkDue')
    expect(fwState(w([5, 20, 35, 50]), T0 + 61 * M)).toBe('canClose')
    expect(fwState(w([], { alarm: { at: T0, note: 'smoke' } }), T0)).toBe('alarm')
    expect(fwState(w([], { alarm: { at: T0, note: 'x', resolvedAt: T0 + M } }), T0 + 2 * M)).toBe('watching')
    expect(checkFwStart({ location: ' ', watcher: 'A' })).toBe('noLocation')
    expect(checkFwStart({ location: 'B2', watcher: '' })).toBe('noWatcher')
    expect(nextFwId([], T0)).toBe('FW-261218-01')
    expect(nextFwId([w([], { id: 'FW-261218-03' })], T0)).toBe('FW-261218-04')
  })
})
