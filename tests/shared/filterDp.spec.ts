import { describe, expect, it } from 'vitest'
import { filterDpStatus, filterForecast, filterLoadPct, nextDpReadingId, type DpReading, type FilterUnit } from '@/components/library/shared/filterDp'

const DAY = 86_400_000
const F: FilterUnit = { id: 'f1', name: 'F1', initialDp: 100, finalDp: 300 }
const r = (id: string, d: number, dp: number, replaced?: boolean): DpReading => ({ id, filterId: 'f1', at: d * DAY, dp, ...(replaced ? { replaced } : {}) })

describe('filterDp', () => {
  it('computes load percentage', () => {
    expect(filterLoadPct(F, 200)).toBe(50)
    expect(filterLoadPct(F, 50)).toBe(0)
    expect(filterLoadPct(F, 350)).toBe(125)
    expect(filterLoadPct({ initialDp: 300, finalDp: 300 }, 310)).toBe(100)
  })

  it('forecasts the change-out date by linear regression', () => {
    expect(filterForecast(F, [{ at: 0, dp: 100 }, { at: 10 * DAY, dp: 150 }, { at: 20 * DAY, dp: 200 }])).toEqual({ slope: 5, dueAt: 40 * DAY })
    expect(filterForecast(F, [{ at: 0, dp: 100 }, { at: DAY, dp: 100 }])).toEqual({ slope: 0, dueAt: null })
    expect(filterForecast(F, [{ at: 0, dp: 100 }])).toEqual({ slope: null, dueAt: null })
    expect(filterForecast(F, [{ at: 0, dp: 100 }, { at: 0, dp: 120 }])).toEqual({ slope: null, dueAt: null })
    expect(filterForecast(F, [{ at: 0, dp: 200 }, { at: DAY, dp: 320 }]).dueAt).toBe(DAY)
  })

  it('classifies each filter and restarts after replacement', () => {
    const list = [r('a', 0, 100, true), r('b', 10, 280), r('c', 20, 310), r('d', 21, 110, true), r('e', 30, 160)]
    const [s] = filterDpStatus([F], list)
    expect(s.readings.map((x) => x.id)).toEqual(['d', 'e'])
    expect(s).toMatchObject({ load: 30, state: 'ok', installedAt: 21 * DAY, slope: 5.6 })
    const [before] = filterDpStatus([F], list.slice(0, 3))
    expect(before.state).toBe('change')
    expect(filterDpStatus([F], list.slice(0, 2))[0].state).toBe('watch')
    expect(filterDpStatus([F], list.slice(0, 2), { watchPct: 95 })[0].state).toBe('ok')
  })

  it('detects sudden drops and empty filters', () => {
    const [s] = filterDpStatus([F], [r('a', 0, 250), r('b', 5, 150)])
    expect(s.state).toBe('drop')
    expect(filterDpStatus([F], [r('a', 0, 250), r('b', 5, 150)], { dropPct: 60 })[0].state).toBe('ok')
    expect(filterDpStatus([F, { ...F, id: 'f2', installedAt: 3 * DAY }], [r('x', 1, 120)])[1]).toMatchObject({ state: 'none', load: null, installedAt: 3 * DAY })
  })

  it('ignores readings before the installation date', () => {
    const [s] = filterDpStatus([{ ...F, installedAt: 5 * DAY }], [r('old', 1, 290), r('new', 6, 120)])
    expect(s.readings.map((x) => x.id)).toEqual(['new'])
  })

  it('numbers readings', () => {
    const at = new Date(2026, 11, 18).getTime()
    expect(nextDpReadingId([{ ...r('DP-261218-007', 0, 1) }, { ...r('DP-261217-009', 0, 1) }], at)).toBe('DP-261218-008')
  })
})
