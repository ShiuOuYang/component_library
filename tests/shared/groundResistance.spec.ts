import { describe, expect, it } from 'vitest'
import {
  checkGroundReadings,
  groundDue,
  groundEvaluate,
  groundLimit,
  groundSpread,
  latestGroundTests,
  nextGroundTestId,
  type GroundTest,
} from '@/components/library/shared/groundResistance'

const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const DAY = 86_400_000

describe('groundResistance', () => {
  it('讀值差異以 62% 讀值為基準', () => {
    expect(groundSpread({ r52: 4.8, r62: 5, r72: 5.1 })).toBe(4)
    expect(groundSpread({ r52: 0, r62: 0, r72: 0 })).toBe(0)
    expect(groundSpread({ r52: 1, r62: 0, r72: 0 })).toBe(Infinity)
  })

  it('有效且不超過上限才合格', () => {
    expect(groundEvaluate({ r52: 4.8, r62: 5, r72: 5.1 }, 10)).toEqual({ resistance: 5, spread: 4, valid: true, pass: true })
    expect(groundEvaluate({ r52: 4.8, r62: 5, r72: 5.1 }, 4)).toMatchObject({ valid: true, pass: false })
    expect(groundEvaluate({ r52: 4, r62: 5, r72: 5.6 }, 10)).toMatchObject({ spread: 20, valid: false, pass: false })
    expect(groundEvaluate({ r52: 4, r62: 5, r72: 5.6 }, 10, 25).valid).toBe(true)
  })

  it('上限依接地種類，可覆寫', () => {
    expect(groundLimit({ kind: 'type3' })).toBe(100)
    expect(groundLimit({ kind: 'special' })).toBe(10)
    expect(groundLimit({ kind: 'type1', limit: 20 })).toBe(20)
  })

  it('年度到期狀態', () => {
    expect(groundDue(undefined, T0)).toEqual({ state: 'never' })
    expect(groundDue(T0 - 400 * DAY, T0)).toMatchObject({ state: 'overdue', daysLeft: -35 })
    expect(groundDue(T0 - 350 * DAY, T0)).toMatchObject({ state: 'soon', daysLeft: 15, dueAt: T0 + 15 * DAY })
    expect(groundDue(T0 - 10 * DAY, T0).state).toBe('ok')
    expect(groundDue(T0 - 100 * DAY, T0, 90).state).toBe('overdue')
  })

  it('讀值檢查、最近紀錄與編號', () => {
    expect(checkGroundReadings({ r52: 1, r62: 2, r72: null })).toBe('noReadings')
    expect(checkGroundReadings({ r52: -1, r62: 2, r72: 3 })).toBe('noReadings')
    expect(checkGroundReadings({ r52: 1, r62: 2, r72: 3 })).toBeNull()
    const mk = (id: string, pointId: string, at: number) => ({ id, pointId, at }) as GroundTest
    const m = latestGroundTests([mk('a', 'P1', T0 - DAY), mk('b', 'P1', T0), mk('c', 'P2', T0 - 2 * DAY)])
    expect(m.get('P1')?.id).toBe('b')
    expect(m.get('P2')?.id).toBe('c')
    expect(nextGroundTestId([mk('GR-261218-004', 'P1', T0)], T0)).toBe('GR-261218-005')
    expect(nextGroundTestId([], T0)).toBe('GR-261218-001')
  })
})
