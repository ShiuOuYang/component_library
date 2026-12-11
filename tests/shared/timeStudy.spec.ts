import { describe, expect, it } from 'vitest'
import { completedCycles, cyclesNeeded, elementStats, standardTime, stats, suggestOutliers, type StudyElement, type StudyReading } from '@/components/library/shared/timeStudy'

const els: StudyElement[] = [
  { id: 'a', name: '取件' },
  { id: 'b', name: '鎖附', rating: 110 },
]
const rd = (cycle: number, element: string, ms: number, excluded?: boolean): StudyReading => ({ cycle, element, ms, ...(excluded ? { excluded } : {}) })

describe('timeStudy', () => {
  it('computes basic statistics', () => {
    expect(stats([])).toEqual({ n: 0, mean: 0, min: 0, max: 0, sd: 0 })
    const s = stats([2, 4, 4, 4, 5, 5, 7, 9])
    expect(s.mean).toBe(5)
    expect(s.sd).toBeCloseTo(2.138, 3)
    expect(stats([3])).toMatchObject({ n: 1, sd: 0 })
  })

  it('excludes marked readings and flags outliers', () => {
    const list = [rd(1, 'a', 1000), rd(2, 'a', 1100), rd(3, 'a', 900), rd(4, 'a', 1000), rd(5, 'a', 1050), rd(6, 'a', 950), rd(7, 'a', 4000)]
    expect(suggestOutliers(list, 'a').map((r) => r.cycle)).toEqual([7])
    expect(suggestOutliers(list.slice(0, 3), 'a')).toEqual([])
    const five = [rd(1, 's', 8800), rd(2, 's', 9100), rd(3, 's', 8950), rd(4, 's', 13400), rd(5, 's', 9000)]
    expect(suggestOutliers(five, 's').map((r) => r.cycle)).toEqual([4])
    expect(suggestOutliers([rd(1, 'z', 1000), rd(2, 'z', 1000), rd(3, 'z', 1000), rd(4, 'z', 1010)], 'z')).toEqual([])
    const ex = list.map((r) => (r.cycle === 7 ? { ...r, excluded: true } : r))
    expect(elementStats(ex, 'a').mean).toBe(1000)
  })

  it('suggests how many cycles are needed', () => {
    expect(cyclesNeeded([1000])).toBeNull()
    expect(cyclesNeeded([1000, 1000, 1000])).toBe(1)
    expect(cyclesNeeded([900, 1100, 950, 1050], 0.05, 1.96)).toBe(13)
  })

  it('computes normal and standard time from complete cycles', () => {
    const list = [rd(1, 'a', 2000), rd(1, 'b', 5000), rd(2, 'a', 2200), rd(2, 'b', 5000), rd(3, 'a', 1800)]
    expect(completedCycles(els, list)).toBe(2)
    expect(completedCycles([], list)).toBe(0)
    const r = standardTime(els, list, 10)
    expect(r.elements.map((e) => [e.id, e.stats.mean, e.normal])).toEqual([
      ['a', 2000, 2000],
      ['b', 5000, 5500],
    ])
    expect(r.normal).toBe(7500)
    expect(r.standard).toBeCloseTo(8250)
    expect(r.cycles).toBe(2)
  })
})
