import { describe, expect, it } from 'vitest'
import { isSamePeriod, periodRange, periodStart, quarterOf, shiftPeriod, weekNumber } from '@/components/library/shared/period'

const D = (y: number, m: number, d: number) => new Date(y, m - 1, d)
const ymd = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

describe('period', () => {
  it('periodStart：各單位的開始', () => {
    const d = new Date(2026, 11, 6, 15, 30) // 週日
    expect(ymd(periodStart(d, 'day'))).toBe('2026-12-6')
    expect(periodStart(d, 'day').getHours()).toBe(0)
    expect(ymd(periodStart(d, 'week'))).toBe('2026-11-30') // 週一開始
    expect(ymd(periodStart(d, 'week', { weekStartsOn: 0 }))).toBe('2026-12-6')
    expect(ymd(periodStart(d, 'month'))).toBe('2026-12-1')
    expect(ymd(periodStart(d, 'quarter'))).toBe('2026-10-1')
    expect(ymd(periodStart(d, 'year'))).toBe('2026-1-1')
  })

  it('periodRange：end 是最後一毫秒，nextStart 是下一期開始', () => {
    const r = periodRange(D(2026, 2, 10), 'month')
    expect(ymd(r.start)).toBe('2026-2-1')
    expect(ymd(r.end)).toBe('2026-2-28')
    expect(r.end.getHours()).toBe(23)
    expect(r.end.getMilliseconds()).toBe(999)
    expect(ymd(r.nextStart)).toBe('2026-3-1')
    expect(ymd(periodRange(D(2028, 2, 10), 'month').end)).toBe('2028-2-29')
    const q = periodRange(D(2026, 11, 15), 'quarter')
    expect([ymd(q.start), ymd(q.end)]).toEqual(['2026-10-1', '2026-12-31'])
  })

  it('shiftPeriod：月底不會跳月，跨年正確', () => {
    expect(ymd(shiftPeriod(D(2026, 1, 31), 'month', 1))).toBe('2026-2-1')
    expect(ymd(shiftPeriod(D(2026, 12, 15), 'month', 1))).toBe('2027-1-1')
    expect(ymd(shiftPeriod(D(2026, 1, 15), 'quarter', -1))).toBe('2025-10-1')
    expect(ymd(shiftPeriod(D(2026, 12, 31), 'day', 1))).toBe('2027-1-1')
    expect(ymd(shiftPeriod(D(2026, 12, 6), 'week', -1))).toBe('2026-11-23')
    expect(ymd(shiftPeriod(D(2026, 6, 6), 'year', 2))).toBe('2028-1-1')
  })

  it('weekNumber：ISO 8601（年底可能是隔年第 1 週、年初可能是去年第 53 週）', () => {
    expect(weekNumber(D(2026, 12, 6))).toEqual({ year: 2026, week: 49 })
    expect(weekNumber(D(2026, 1, 1))).toEqual({ year: 2026, week: 1 }) // 週四
    expect(weekNumber(D(2027, 1, 1))).toEqual({ year: 2026, week: 53 }) // 週五 → 2026 第 53 週
    expect(weekNumber(D(2024, 12, 30))).toEqual({ year: 2025, week: 1 })
    expect(weekNumber(D(2026, 3, 30))).toEqual({ year: 2026, week: 14 }) // 跨夏令時間也不受影響
  })

  it('weekNumber：週日開始時，含 1/1 的那週是第 1 週', () => {
    expect(weekNumber(D(2026, 1, 1), { weekStartsOn: 0 })).toEqual({ year: 2026, week: 1 })
    expect(weekNumber(D(2026, 1, 4), { weekStartsOn: 0 })).toEqual({ year: 2026, week: 2 })
    expect(weekNumber(D(2026, 12, 6), { weekStartsOn: 0 })).toEqual({ year: 2026, week: 50 })
  })

  it('isSamePeriod / quarterOf', () => {
    expect(isSamePeriod(D(2026, 12, 1), D(2026, 12, 6), 'week')).toBe(true)
    expect(isSamePeriod(D(2026, 11, 29), D(2026, 12, 6), 'week')).toBe(false)
    expect(quarterOf(D(2026, 3, 31))).toBe(1)
    expect(quarterOf(D(2026, 4, 1))).toBe(2)
  })
})
