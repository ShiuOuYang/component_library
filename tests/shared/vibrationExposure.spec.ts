import { describe, expect, it } from 'vitest'
import { checkVibRecord, nextVibId, vibExposure, vibMinutesLeft, vibPoints, type VibRecord } from '@/components/library/shared/vibrationExposure'

describe('vibrationExposure', () => {
  it('computes A(8), points and level', () => {
    expect(vibPoints(5, 120)).toBe(100)
    expect(vibPoints(-1, 60)).toBe(0)
    expect(vibExposure([{ magnitude: 5, minutes: 120 }, { magnitude: 3, minutes: 60 }])).toEqual({ a8: 2.72, points: 118, totalMinutes: 180, level: 'action' })
    expect(vibExposure([])).toEqual({ a8: 0, points: 0, totalMinutes: 0, level: 'ok' })
    expect(vibExposure([{ magnitude: 6, minutes: 480 }, { magnitude: Number.NaN, minutes: 60 }])).toMatchObject({ a8: 6, totalMinutes: 480, level: 'over' })
    expect(vibExposure([{ magnitude: 4, minutes: 120 }], 2, 3).level).toBe('action')
  })

  it('works out how long a tool can still be used', () => {
    expect(vibMinutesLeft(5, 0, 2.5)).toBe(120)
    expect(vibMinutesLeft(5, 0, 5)).toBe(480)
    expect(vibMinutesLeft(5, 2.5, 5)).toBe(360)
    expect(vibMinutesLeft(5, 2.72, 2.5)).toBe(0)
    expect(vibMinutesLeft(0, 1, 5)).toBe(Infinity)
  })

  it('checks a record and numbers records', () => {
    expect(checkVibRecord(' ', [{ magnitude: 5, minutes: 10 }])).toBe('noWorker')
    expect(checkVibRecord('A', [{ magnitude: 5, minutes: 0 }])).toBe('noUse')
    expect(checkVibRecord('A', [{ magnitude: 5, minutes: 10 }])).toBeNull()
    const at = new Date(2026, 11, 18, 10).getTime()
    expect(nextVibId([], at)).toBe('HAV-261218-001')
    const r = { id: 'HAV-261218-004' } as VibRecord
    expect(nextVibId([r], at)).toBe('HAV-261218-005')
  })
})
