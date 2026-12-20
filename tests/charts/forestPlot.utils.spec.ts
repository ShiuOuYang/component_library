import { describe, expect, it } from 'vitest'
import { forestCounts, forestDomain, forestRows, forestStatus, normalQuantile, sampleInterval, tCritical } from '@/components/library/charts/utils/forestPlot'

describe('forestPlot', () => {
  it('常態反函數與 t 臨界值（對照查表值）', () => {
    expect(normalQuantile(0.975)).toBeCloseTo(1.95996, 4)
    expect(normalQuantile(0.005)).toBeCloseTo(-2.5758, 3)
    expect(normalQuantile(0.5)).toBeCloseTo(0, 6)
    expect(tCritical(1)).toBeCloseTo(12.706, 2)
    expect(tCritical(2)).toBeCloseTo(4.303, 3)
    expect(tCritical(4)).toBeCloseTo(2.776, 2)
    expect(tCritical(9)).toBeCloseTo(2.262, 3)
    expect(tCritical(30)).toBeCloseTo(2.042, 3)
    expect(tCritical(9, 0.99)).toBeCloseTo(3.25, 2)
    expect(tCritical(20, 0.9)).toBeCloseTo(1.725, 3)
    expect(tCritical(0)).toBeNaN()
  })

  it('由樣本算平均與信賴區間；少於 2 筆為 null；跟目標比較', () => {
    const s = sampleInterval([1, 2, 3, 4, 5, 'x'])!
    expect(s.n).toBe(5)
    expect(s.mean).toBe(3)
    expect(s.sd).toBeCloseTo(1.5811, 4)
    expect(s.lower).toBeCloseTo(1.037, 2)
    expect(s.upper).toBeCloseTo(4.963, 2)
    expect(sampleInterval([7])).toBeNull()
    expect(forestStatus(1, 2, 0.5)).toBe('above')
    expect(forestStatus(1, 2, 3)).toBe('below')
    expect(forestStatus(1, 2, 1.5)).toBe('overlap')
    expect(forestStatus(1, 2, null)).toBe('none')
  })

  it('整理成列：上下限顛倒對調、缺值略過、樣本模式、排序；範圍與計數', () => {
    const data = [
      { g: 'A', m: 10, lo: 9, hi: 11, n: 20 },
      { g: 'B', m: 13, lo: 14, hi: 12 },
      { g: 'C', m: 'x', lo: 1, hi: 2 },
      { g: 'D', m: 7, lo: 6.5, hi: 7.5, n: '8' },
      { g: 'E', m: 10.5, lo: 9.5, hi: 13 },
    ]
    const opts = { labelField: 'g', valueField: 'm', lowerField: 'lo', upperField: 'hi', nField: 'n', reference: 11.5 }
    const rows = forestRows(data, opts)
    expect(rows.map((r) => [r.key, r.lower, r.upper, r.n, r.status])).toEqual([
      ['A', 9, 11, 20, 'below'],
      ['B', 12, 14, null, 'above'],
      ['D', 6.5, 7.5, 8, 'below'],
      ['E', 9.5, 13, null, 'overlap'],
    ])
    expect(forestRows(data, { ...opts, sort: 'mean' }).map((r) => r.key)).toEqual(['B', 'E', 'A', 'D'])
    expect(forestRows(data, { ...opts, sort: 'width' }).map((r) => r.key)).toEqual(['E', 'A', 'B', 'D'])
    expect(forestRows(data, { ...opts, sort: 'status' }).map((r) => r.key)).toEqual(['B', 'A', 'D', 'E'])
    expect(forestCounts(rows)).toEqual({ above: 1, below: 2, overlap: 1, none: 0 })
    const s = forestRows([{ g: 'S', xs: [1, 2, 3, 4, 5] }, { g: 'T', xs: [1] }], { ...opts, samplesField: 'xs', reference: null })
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ key: 'S', mean: 3, n: 5, status: 'none' })
    const [lo, hi] = forestDomain(rows, [20])
    expect(lo).toBeLessThan(6.5)
    expect(hi).toBeGreaterThan(20)
    expect(forestDomain([])).toEqual([0, 1])
  })
})
