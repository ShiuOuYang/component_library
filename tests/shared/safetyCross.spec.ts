import { describe, expect, it } from 'vitest'
import { safetyCrossCells, safetyDateOf, safetyDaysBetween, safetyDaysWithout, safetyMonthSummary, type SafetyDay } from '@/components/library/shared/safetyCross'

const DAYS: SafetyDay[] = [
  { date: '2026-11-03', level: 'lostTime' },
  { date: '2026-12-02', level: 'recordable' },
  { date: '2026-12-10', level: 'nearMiss' },
  { date: '2026-12-11', level: 'safe' },
]

describe('safetyCross', () => {
  it('十字形排列', () => {
    const dec = safetyCrossCells(2026, 12)
    expect(dec).toHaveLength(49)
    expect(dec.slice(0, 7)).toEqual([null, null, 1, 2, 3, null, null])
    expect(dec.slice(14, 21)).toEqual([7, 8, 9, 10, 11, 12, 13])
    expect(dec.slice(42)).toEqual([null, null, 31, null, null, null, null])
    expect(safetyCrossCells(2026, 2).filter((d) => d !== null)).toHaveLength(28)
  })

  it('日期換算與相差天數', () => {
    expect(safetyDateOf(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05')
    expect(safetyDaysBetween('2026-02-27', '2026-03-01')).toBe(2)
  })

  it('無災害天數與當月統計', () => {
    expect(safetyDaysWithout(DAYS, ['lostTime'], '2026-12-18')).toBe(45)
    expect(safetyDaysWithout(DAYS, ['recordable', 'lostTime'], '2026-12-18')).toBe(16)
    expect(safetyDaysWithout([], ['lostTime'], '2026-12-18', '2026-01-01')).toBe(351)
    expect(safetyDaysWithout([], ['lostTime'], '2026-12-18')).toBeNull()
    expect(safetyMonthSummary(DAYS, 2026, 12)).toEqual({ safe: 1, nearMiss: 1, firstAid: 0, recordable: 1, lostTime: 0 })
  })
})
