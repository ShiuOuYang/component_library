import { describe, expect, it } from 'vitest'
import { fanDomain, fanOutside, fanPeriods, quantileSorted, widestFan } from '@/components/library/charts/utils/fanChart'

describe('fanChart：分位數', () => {
  it('quantileSorted 線性內插', () => {
    expect(quantileSorted([1, 2, 3, 4, 5], 50)).toBe(3)
    expect(quantileSorted([1, 2, 3, 4], 25)).toBe(1.75)
    expect(quantileSorted([], 50)).toBeNull()
  })

  it('樣本模式：每期算中位數與各層分位數，寬的層在前；沒有數值的期略過', () => {
    const xs = Array.from({ length: 101 }, (_, i) => i)
    const ps = fanPeriods(
      [
        { w: 'W1', s: xs, act: 50 },
        { w: 'W2', s: ['x'] },
        { w: 'W3', s: xs.map((v) => v * 2), act: 300 },
      ],
      { xField: 'w', samplesField: 's', actualField: 'act', bands: [[25, 75], [5, 95]] }
    )
    expect(ps.map((p) => p.key)).toEqual(['W1', 'W3'])
    expect(ps[0].median).toBe(50)
    expect(ps[0].n).toBe(101)
    expect(ps[0].bands.map((b) => [b.p, b.lo, b.hi])).toEqual([
      [[5, 95], 5, 95],
      [[25, 75], 25, 75],
    ])
    expect(ps[1].index).toBe(1)
  })

  it('欄位模式：上下限顛倒時自動對調；fanOutside 與 widestFan', () => {
    const ps = fanPeriods(
      [
        { d: '1', lo: 9, hi: 11, q1: 9.5, q3: 10.5, m: 10, a: 10.2 },
        { d: '2', lo: 12, hi: 8, q1: 9.4, q3: 10.6, m: 10, a: 12.5 },
        { d: '3', lo: 9.5, hi: 10.5, m: 10, a: 9.1 },
      ],
      { xField: 'd', bandFields: [['lo', 'hi'], ['q1', 'q3']], medianField: 'm', actualField: 'a' }
    )
    expect(ps[1].bands[0]).toMatchObject({ lo: 8, hi: 12 })
    expect(ps[2].bands).toHaveLength(1)
    expect(fanOutside(ps).map((o) => [o.period.key, o.side])).toEqual([
      ['2', 'above'],
      ['3', 'below'],
    ])
    expect(widestFan(ps)?.key).toBe('2')
    const [lo, hi] = fanDomain(ps, [15])
    expect(lo).toBeLessThan(8)
    expect(hi).toBeGreaterThan(15)
    expect(fanDomain([])).toEqual([0, 1])
  })
})
