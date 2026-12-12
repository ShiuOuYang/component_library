import { describe, expect, it } from 'vitest'
import {
  checkForkliftStart,
  checkForkliftSubmit,
  findForklift,
  forkliftServiceDue,
  forkliftVerdict,
  lastForkliftInspection,
  type Forklift,
  type ForkliftCheckItem,
  type ForkliftInspection,
} from '@/components/library/shared/forkliftCheck'

const items: ForkliftCheckItem[] = [
  { id: 'brake', label: '煞車', critical: true },
  { id: 'horn', label: '喇叭', critical: true },
  { id: 'light', label: '頭燈' },
]
const fleet: Forklift[] = [
  { id: 'FL-01', name: '1 號車', hours: 1200, serviceAt: 1250 },
  { id: 'FL-02', name: '2 號車', lockedOut: true },
]

describe('forkliftCheck', () => {
  it('works out the verdict from the answers', () => {
    expect(forkliftVerdict(items, {})).toMatchObject({ answered: 0, total: 3, complete: false, pass: false })
    expect(forkliftVerdict(items, { brake: 'ok', horn: 'ok', light: 'ng' })).toEqual({ answered: 3, total: 3, failed: ['light'], critical: [], complete: true, pass: true })
    expect(forkliftVerdict(items, { brake: 'ng', horn: 'ok', light: 'ng' })).toMatchObject({ failed: ['brake', 'light'], critical: ['brake'], pass: false })
    expect(forkliftVerdict([], {}).complete).toBe(false)
  })

  it('checks before starting and before submitting', () => {
    const f = findForklift(fleet, ' fl-01 ') as Forklift
    expect(f.name).toBe('1 號車')
    expect(checkForkliftStart(fleet, 'X')).toBe('unknown')
    expect(checkForkliftStart(fleet, 'FL-02')).toBe('lockedOut')
    expect(checkForkliftStart(fleet, 'FL-01')).toBeNull()
    const all = { brake: 'ok', horn: 'ok', light: 'ok' } as const
    expect(checkForkliftSubmit(f, items, all, null)).toBe('noHours')
    expect(checkForkliftSubmit(f, items, all, 1100)).toBe('hoursBackward')
    expect(checkForkliftSubmit(f, items, { brake: 'ok' }, 1201)).toBe('incomplete')
    expect(checkForkliftSubmit(f, items, { ...all, light: 'ng' }, 1201)).toBe('needRemark')
    expect(checkForkliftSubmit(f, items, { ...all, light: 'ng' }, 1201, '燈泡不亮')).toBeNull()
    expect(forkliftServiceDue(f, 1249.9)).toBe(false)
    expect(forkliftServiceDue(f, 1250)).toBe(true)
    expect(forkliftServiceDue(fleet[1], 9999)).toBe(false)
  })

  it('finds the latest inspection of the day', () => {
    const now = new Date(2026, 11, 12, 14, 0).getTime()
    const x = (forklift: string, at: Date): ForkliftInspection => ({ forklift, at: at.getTime(), hours: 0, answers: {}, failed: [], critical: [], pass: true })
    const log = [x('FL-01', new Date(2026, 11, 11, 22, 0)), x('fl-01', new Date(2026, 11, 12, 7, 0)), x('FL-01', new Date(2026, 11, 12, 13, 0)), x('FL-02', new Date(2026, 11, 12, 13, 30))]
    expect(lastForkliftInspection(log, fleet[0], now)?.at).toBe(new Date(2026, 11, 12, 13, 0).getTime())
    expect(lastForkliftInspection(log.slice(0, 1), fleet[0], now)).toBeNull()
  })
})
