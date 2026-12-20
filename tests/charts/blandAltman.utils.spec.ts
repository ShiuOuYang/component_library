import { describe, expect, it } from 'vitest'
import { blandAltmanPoints, blandAltmanStats, blandAltmanStatus, withinLimit } from '@/components/library/charts/utils/blandAltman'

const pairs = [
  [10.1, 10.0],
  [12.3, 12.0],
  [9.8, 9.9],
  [15.2, 14.8],
  [11.0, 10.7],
  [13.4, 13.1],
  [8.9, 8.8],
  [14.1, 13.7],
]
const data = pairs.map(([a, b], i) => ({ id: `G${i + 1}`, a, b }))

describe('blandAltman utils', () => {
  it('整理點：平均與差值；略過非數字；標籤欄', () => {
    const pts = blandAltmanPoints([...data, { a: 'x', b: 1 }, { a: 2 }, null as unknown as Record<string, unknown>], { aField: 'a', bField: 'b', labelField: 'id' })
    expect(pts).toHaveLength(8)
    expect(pts[0].mean).toBeCloseTo(10.05)
    expect(pts[0].diff).toBeCloseTo(0.1)
    expect(pts[0].label).toBe('G1')
    expect(blandAltmanPoints([{ a: '3', b: '1' }], { aField: 'a', bField: 'b' })[0]).toMatchObject({ label: '1', diff: 2 })
  })

  it('百分比模式：差值除以平均；平均為 0 的列略過', () => {
    const pts = blandAltmanPoints([{ a: 11, b: 9 }, { a: 1, b: -1 }], { aField: 'a', bField: 'b', mode: 'percent' })
    expect(pts).toHaveLength(1)
    expect(pts[0].diff).toBeCloseTo(20)
  })

  it('偏差、界限、信賴區間與比例偏差', () => {
    const s = blandAltmanStats(blandAltmanPoints(data, { aField: 'a', bField: 'b' }))!
    expect(s.n).toBe(8)
    expect(s.bias).toBeCloseTo(0.225, 6)
    expect(s.sd).toBeCloseTo(0.17525, 4)
    expect(s.lower).toBeCloseTo(-0.1185, 3)
    expect(s.upper).toBeCloseTo(0.5685, 3)
    expect(s.biasCI[0]).toBeCloseTo(0.0785, 3)
    expect(s.biasCI[1]).toBeCloseTo(0.3715, 3)
    // 界限的信賴區間比偏差的寬
    expect(s.upperCI[1] - s.upperCI[0]).toBeGreaterThan(s.biasCI[1] - s.biasCI[0])
    expect(s.biased).toBe(true)
    expect(s.proportional).toBe(true)
    expect(s.slope).toBeGreaterThan(0)
  })

  it('沒有偏差、少於 2 點', () => {
    const s = blandAltmanStats(blandAltmanPoints([{ a: 1, b: 1.1 }, { a: 2, b: 1.9 }, { a: 3, b: 3.1 }, { a: 4, b: 3.9 }], { aField: 'a', bField: 'b' }))!
    expect(s.bias).toBeCloseTo(0)
    expect(s.biased).toBe(false)
    expect(blandAltmanStats(blandAltmanPoints([{ a: 1, b: 2 }], { aField: 'a', bField: 'b' }))).toBeNull()
  })

  it('信賴水準越高界限越寬', () => {
    const pts = blandAltmanPoints(data, { aField: 'a', bField: 'b' })
    const s95 = blandAltmanStats(pts, 0.95)!
    const s99 = blandAltmanStats(pts, 0.99)!
    expect(s99.upper - s99.lower).toBeGreaterThan(s95.upper - s95.lower)
  })

  it('點的狀態與可接受誤差內的比例', () => {
    const pts = blandAltmanPoints([...data, { a: 20, b: 18 }], { aField: 'a', bField: 'b' })
    const s = blandAltmanStats(pts)!
    expect(blandAltmanStatus(pts[8], s)).toBe('above')
    expect(blandAltmanStatus(pts[0], s)).toBe('inside')
    expect(blandAltmanStatus(pts[0], null)).toBe('inside')
    const base = blandAltmanPoints(data, { aField: 'a', bField: 'b' })
    expect(withinLimit(base, 0.3)).toBe(0.75)
    expect(withinLimit([], 1)).toBeNull()
    expect(withinLimit(base, -1)).toBeNull()
  })
})
