import { describe, expect, it } from 'vitest'
import {
  checkNearMiss,
  checkNearMissStatus,
  nearMissDaysLeft,
  nearMissDueAt,
  nearMissOverdue,
  nearMissSummary,
  nextNearMissId,
  type NearMissReport,
} from '@/components/library/shared/nearMiss'

const at = new Date(2026, 11, 12, 10, 0).getTime()
const report = (id: string, patch: Partial<NearMissReport> = {}): NearMissReport => ({
  id,
  at,
  location: '倉庫',
  category: 'slip',
  severity: 'medium',
  description: '地上有油漬差點滑倒',
  status: 'open',
  dueAt: nearMissDueAt(at, 'medium'),
  ...patch,
})

describe('nearMiss', () => {
  it('checks a draft and gives a due date by severity', () => {
    expect(checkNearMiss({})).toBe('noLocation')
    expect(checkNearMiss({ location: '倉庫' })).toBe('noCategory')
    expect(checkNearMiss({ location: '倉庫', category: 'slip', description: '滑' })).toBe('noDescription')
    expect(checkNearMiss({ location: '倉庫', category: 'slip', description: '地上有油漬' })).toBeNull()
    expect(nearMissDueAt(at, 'high')).toBe(new Date(2026, 11, 15, 23, 59, 59, 999).getTime())
    expect(nearMissDueAt(at, 'low', { low: 1, medium: 2, high: 0 })).toBe(new Date(2026, 11, 13, 23, 59, 59, 999).getTime())
  })

  it('tracks overdue reports and counts them', () => {
    const later = new Date(2026, 11, 21, 9, 0).getTime()
    const r = report('NM-261212-01')
    expect(nearMissOverdue(r, later)).toBe(true)
    expect(nearMissDaysLeft(r, later)).toBe(-2)
    expect(nearMissDaysLeft(r, at)).toBe(8)
    expect(nearMissOverdue({ ...r, status: 'actioned' }, later)).toBe(false)
    const list = [r, report('B', { status: 'actioned', severity: 'high' }), report('C', { status: 'closed', severity: 'high' }), report('D', { severity: 'high' })]
    expect(nearMissSummary(list, later)).toEqual({ open: 2, actioned: 1, closed: 1, overdue: 2, high: 2 })
  })

  it('numbers reports per day and checks status changes', () => {
    expect(nextNearMissId([], at)).toBe('NM-261212-01')
    expect(nextNearMissId([report('NM-261212-01'), report('NM-261212-07'), report('NM-261211-09')], at)).toBe('NM-261212-08')
    const r = report('X')
    expect(checkNearMissStatus(undefined, 'actioned', 'x')).toBe('unknown')
    expect(checkNearMissStatus(r, 'actioned', ' ')).toBe('noAction')
    expect(checkNearMissStatus(r, 'closed')).toBe('notActioned')
    expect(checkNearMissStatus(r, 'actioned', '加裝止滑墊')).toBeNull()
    expect(checkNearMissStatus({ ...r, status: 'actioned' }, 'closed')).toBeNull()
  })
})
