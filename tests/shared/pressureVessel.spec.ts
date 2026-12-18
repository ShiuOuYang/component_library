import { describe, expect, it } from 'vitest'
import { nextPressureId, pressureDaysLeft, pressureDue, pressureState, sortPressureItems, type PressureItem } from '@/components/library/shared/pressureVessel'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 18).getTime()
const item = (id: string, over: Partial<PressureItem> = {}): PressureItem => ({ id, tag: id, name: id, kind: 'vessel', interval: 365, ...over })

describe('pressureVessel', () => {
  it('到期日與剩餘天數', () => {
    expect(pressureDue(item('A'))).toBeNull()
    expect(pressureDue(item('A', { lastAt: NOW }))).toBe(NOW + 365 * DAY)
    expect(pressureDaysLeft(item('A', { lastAt: NOW - 300 * DAY }), NOW)).toBe(65)
    expect(pressureDaysLeft(item('A', { lastAt: NOW - 370 * DAY }), NOW)).toBe(-5)
  })

  it('狀態：不合格、未檢查、逾期、即將到期、正常', () => {
    expect(pressureState(item('A', { lastAt: NOW, lastResult: 'fail' }), NOW)).toBe('failed')
    expect(pressureState(item('A'), NOW)).toBe('new')
    expect(pressureState(item('A', { lastAt: NOW - 366 * DAY }), NOW)).toBe('overdue')
    expect(pressureState(item('A', { lastAt: NOW - 340 * DAY }), NOW)).toBe('soon')
    expect(pressureState(item('A', { lastAt: NOW - 340 * DAY }), NOW, 20)).toBe('ok')
    expect(pressureState(item('A', { lastAt: NOW - 10 * DAY, lastResult: 'conditional' }), NOW)).toBe('ok')
  })

  it('依急迫程度排序與編號', () => {
    const list = [
      item('ok', { lastAt: NOW - 10 * DAY }),
      item('soon2', { lastAt: NOW - 350 * DAY }),
      item('soon1', { lastAt: NOW - 360 * DAY }),
      item('new'),
      item('late', { lastAt: NOW - 400 * DAY }),
      item('bad', { lastAt: NOW, lastResult: 'fail' }),
    ]
    expect(sortPressureItems(list, NOW).map((i) => i.id)).toEqual(['bad', 'late', 'new', 'soon1', 'soon2', 'ok'])
    expect(nextPressureId([], NOW)).toBe('PV-261218-001')
  })
})
