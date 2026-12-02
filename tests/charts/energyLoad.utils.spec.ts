import { describe, expect, it } from 'vitest'
import { dayKey, demandStats, overContract, splitByDay, toDate, touCost, touPeriodAt, type TouPeriod } from '@/components/library/charts/utils/energyLoad'

// 2026-11-23 是星期一
const at = (day: number, h: number, m = 0) => new Date(2026, 10, 23 + day, h, m)

describe('energyLoad utils', () => {
  it('時段：星期與時刻，都不符合歸最後一段', () => {
    expect(touPeriodAt(at(0, 17))!.key).toBe('peak')
    expect(touPeriodAt(at(0, 10))!.key).toBe('mid')
    expect(touPeriodAt(at(0, 23, 30))!.key).toBe('mid')
    expect(touPeriodAt(at(0, 3))!.key).toBe('off')
    expect(touPeriodAt(at(0, 22))!.key).toBe('mid') // 22:00 屬於 [22, 24)
    expect(touPeriodAt(at(5, 17))!.key).toBe('off') // 星期六
    expect(touPeriodAt(at(0, 17), [])).toBeNull()
    const custom: TouPeriod[] = [
      { key: 'a', rate: 1, ranges: [[8, 9]] },
      { key: 'b', rate: 2, ranges: [[20, 21]] },
    ]
    expect(touPeriodAt(at(0, 12), custom)!.key).toBe('b')
    expect(touPeriodAt(at(0, 8, 30).toISOString(), custom)!.key).toBe('a')
    expect(toDate(at(0, 1).getTime()).getHours()).toBe(1)
  })

  it('需量統計', () => {
    const data = [100, 200, NaN, 300].map((kw, i) => ({ t: at(0, 0, i * 15), kw }))
    const s = demandStats(data)
    expect(s).toMatchObject({ kwh: 150, maxKw: 300, maxIndex: 3, avgKw: 200 })
    expect(s.loadFactor).toBeCloseTo(2 / 3, 6)
    expect(demandStats(data, 60).kwh).toBe(600)
    expect(demandStats([])).toEqual({ kwh: 0, maxKw: 0, maxIndex: -1, avgKw: 0, loadFactor: 0 })
    expect(demandStats([{ t: 0, kw: 0 }]).loadFactor).toBe(0)
  })

  it('時段電費', () => {
    const c = touCost([
      { t: at(0, 16), kw: 400 },
      { t: at(0, 3), kw: 200 },
      { t: at(0, 4), kw: NaN },
    ])
    expect(c.kwh).toBe(150)
    expect(c.cost).toBeCloseTo(100 * 6.2 + 50 * 1.9, 6)
    expect(c.periods.map((p) => `${p.key}:${p.kwh}:${p.maxKw}`)).toEqual(['peak:100:400', 'mid:0:0', 'off:50:200'])
    expect(c.periods[0].label).toBe('peak')
    expect(touCost([{ t: at(0, 1), kw: 10 }], [])).toEqual({ periods: [], kwh: 0, cost: 0 })
  })

  it('超約', () => {
    const data = [800, 950, 920, NaN].map((kw, i) => ({ t: i, kw }))
    expect(overContract(data, 900)).toEqual({ indices: [1, 2], count: 2, maxKw: 950, maxExcess: 50 })
    expect(overContract(data, 1000)).toEqual({ indices: [], count: 0, maxKw: null, maxExcess: 0 })
    expect(overContract(data, null).count).toBe(0)
    expect(overContract(data, NaN).count).toBe(0)
  })

  it('依日期分組', () => {
    expect(dayKey(at(0, 5))).toBe('2026-11-23')
    const days = splitByDay([
      { t: at(0, 23, 45), kw: 1 },
      { t: at(1, 0), kw: 2 },
      { t: at(1, 0, 15), kw: 3 },
    ])
    expect(days.map((d) => d.key)).toEqual(['2026-11-23', '2026-11-24'])
    expect(days[0].points).toEqual([{ hour: 23.75, kw: 1, index: 0 }])
    expect(days[1].points.map((p) => p.index)).toEqual([1, 2])
  })
})
