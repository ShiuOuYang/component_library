import { describe, expect, it } from 'vitest'
import {
  addDays,
  checkRetain,
  daysLeft,
  dueForDisposal,
  findRetained,
  retainStatus,
  summarizeRetain,
  toDateString,
  type RetainSample,
} from '@/components/library/shared/sampleRetain'

const s = (id: string, lot: string, until: string, extra: Partial<RetainSample> = {}): RetainSample => ({
  id,
  lot,
  location: 'R-01',
  retainedAt: '2025-12-01',
  until,
  ...extra,
})

describe('sampleRetain', () => {
  it('adds days across months and leap years', () => {
    expect(addDays('2026-12-11', 365)).toBe('2027-12-11')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-01-31', 30)).toBe('2026-03-02')
    expect(addDays('bad', 3)).toBe('bad')
    expect(toDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })

  it('keeps a sample through its until date, then marks it due', () => {
    const a = s('a', 'L1', '2026-12-11')
    expect(daysLeft(a, '2026-12-01')).toBe(10)
    expect(retainStatus(a, '2026-10-01')).toBe('kept')
    expect(retainStatus(a, '2026-12-01')).toBe('dueSoon')
    expect(retainStatus(a, '2026-12-11')).toBe('dueSoon')
    expect(retainStatus(a, '2026-12-12')).toBe('due')
    expect(retainStatus({ ...a, disposedAt: '2026-12-12' }, '2027-01-01')).toBe('disposed')
    expect(retainStatus(a, '2026-12-01', 5)).toBe('kept')
  })

  it('finds by lot, lists due ones and summarizes', () => {
    const list = [
      s('a', 'L1', '2026-12-01'),
      s('b', 'l2', '2026-11-01'),
      s('c', 'L2', '2027-12-01', { retainedAt: '2026-12-01' }),
      s('d', 'L3', '2026-10-01', { disposedAt: '2026-10-05' }),
      s('e', 'L4', '2026-12-20'),
    ]
    expect(findRetained(list, ' L2 ').map((x) => x.id)).toEqual(['c', 'b'])
    expect(dueForDisposal(list, '2026-12-11').map((x) => x.id)).toEqual(['b', 'a'])
    expect(summarizeRetain(list, '2026-12-11')).toEqual({ kept: 2, dueSoon: 1, due: 2, disposed: 1 })
  })

  it('rejects a second sample of a kept lot and unknown locations', () => {
    const list = [s('a', 'L1', '2027-01-01'), s('d', 'L3', '2026-01-01', { disposedAt: '2026-01-05' })]
    expect(checkRetain(list, 'l1', null)).toBe('duplicate')
    expect(checkRetain(list, 'L1', null, { allowMultiple: true })).toBeNull()
    expect(checkRetain(list, 'L3', 'R-02', { locations: ['R-01', 'R-02'] })).toBeNull()
    expect(checkRetain(list, 'L9', 'X-9', { locations: ['R-01'] })).toBe('location')
    expect(checkRetain(list, 'L9', 'X-9', { locations: [] })).toBeNull()
  })
})
