import { describe, expect, it } from 'vitest'
import { esdAllowed, esdPass, esdRoster, esdStatus, type EsdRecord } from '@/components/library/shared/esdCheck'
import { countReads } from './countReads'

const H = 3600_000
const rec = (operator: string, at: number, pass: boolean): EsdRecord => ({ operator, at, pass, results: { wrist: pass, foot: true } })

describe('esdCheck', () => {
  it('esdPass needs every kind to be true', () => {
    expect(esdPass({ wrist: true, foot: true }, ['wrist', 'foot'])).toBe(true)
    expect(esdPass({ wrist: true }, ['wrist', 'foot'])).toBe(false)
    expect(esdPass({ wrist: true, foot: false }, ['wrist', 'foot'])).toBe(false)
    expect(esdPass({ wrist: true }, ['wrist'])).toBe(true)
    expect(esdPass({}, [])).toBe(false)
  })

  it('esdStatus: none / valid / expiring / expired / failed, last record wins', () => {
    expect(esdStatus([], 'E1', 0).state).toBe('none')
    const r = [rec('E1', 0, true)]
    expect(esdStatus(r, 'e1', 1 * H)).toMatchObject({ state: 'valid', expiresAt: 8 * H, remainingMs: 7 * H })
    expect(esdStatus(r, 'E1', 7.75 * H).state).toBe('expiring')
    expect(esdStatus(r, 'E1', 8 * H)).toMatchObject({ state: 'expired', remainingMs: 0 })
    expect(esdStatus([...r, rec('E1', H, false)], 'E1', 2 * H).state).toBe('failed')
    expect(esdStatus([rec('E1', H, false), rec('E1', 2 * H, true)], 'E1', 3 * H).state).toBe('valid')
    expect(esdStatus(r, 'E1', 1 * H, { validFor: H, soonMs: 0 }).state).toBe('expired')
  })

  it('esdAllowed and esdRoster', () => {
    expect(esdAllowed({ state: 'valid' })).toBe(true)
    expect(esdAllowed({ state: 'expiring' })).toBe(true)
    expect(esdAllowed({ state: 'failed' })).toBe(false)
    const roster = esdRoster([rec('E1', 0, true), rec('E2', H, false), rec('e1', 2 * H, true)], 3 * H)
    expect(roster.map((s) => [s.operator, s.state])).toEqual([
      ['e1', 'valid'],
      ['E2', 'failed'],
    ])
  })

  it('esdRoster：沒有照時間排的、同一個時間的，跟一個一個查的一樣', () => {
    const records = [rec('E1', 2 * H, true), rec('E3', H, true), rec('e1', H, false), rec('E3', H, false), rec(' E2', 0, true)]
    const roster = esdRoster(records, 3 * H)
    expect(roster.map((s) => [s.operator, s.state])).toEqual([
      ['e1', 'valid'],
      ['E3', 'failed'],
      ['E2', 'valid'],
    ])
    for (const s of roster) expect(s).toEqual(esdStatus(records, s.operator, 3 * H))
  })

  it('esdRoster：一千個人時，每一筆只看固定幾次', () => {
    const { rows, reads } = countReads(Array.from({ length: 1000 }, (_, i) => rec(`E${i}`, i, true)), 'operator')
    expect(esdRoster(rows, 0)).toHaveLength(1000)
    expect(reads()).toBeLessThan(6000)
  })
})
