import { describe, expect, it } from 'vitest'
import {
  compareDivergingRows,
  divergingExtent,
  divergingNet,
  divergingRows,
  divergingSideMax,
  levelSide,
  neutralLevel,
  sortDivergingRows,
} from '@/components/library/charts/utils/divergingBar'

const DATA = [
  { label: 'Q1', counts: [10, 20, 30, 25, 15] },
  { label: 'Q2', counts: [40, 30, 10, 10, 10] },
  { label: 'Q3', counts: [0, 0, 0, 0, 0] },
]

describe('divergingBar utils', () => {
  it('中立與正負面', () => {
    expect(neutralLevel(5)).toBe(2)
    expect(neutralLevel(4)).toBe(-1)
    expect([0, 1, 2, 3, 4].map((l) => levelSide(l, 5))).toEqual([-1, -1, 0, 1, 1])
    expect([0, 1, 2, 3].map((l) => levelSide(l, 4))).toEqual([-1, -1, 1, 1])
  })

  it('split：中立跨中線、負面往左、正面往右', () => {
    const [r] = divergingRows(DATA, 5)
    expect(r.total).toBe(100)
    expect(r.negative).toBeCloseTo(0.3)
    expect(r.neutral).toBeCloseTo(0.3)
    expect(r.positive).toBeCloseTo(0.4)
    const seg = (l: number) => r.segments.find((s) => s.level === l)!
    expect(seg(2).x0).toBeCloseTo(-0.15)
    expect(seg(2).x1).toBeCloseTo(0.15)
    expect(seg(1).x1).toBeCloseTo(-0.15)
    expect(seg(1).x0).toBeCloseTo(-0.35)
    expect(seg(0).x0).toBeCloseTo(-0.45)
    expect(seg(3).x0).toBeCloseTo(0.15)
    expect(seg(4).x1).toBeCloseTo(0.55)
    expect(r.segments.map((s) => s.level)).toEqual([0, 1, 2, 3, 4])
    expect(divergingExtent(divergingRows(DATA, 5))).toBeCloseTo(0.75)
  })

  it('side 與 count 模式、偶數級、空列', () => {
    const rs = divergingRows(DATA, 5, { neutral: 'side', mode: 'count' })
    const n = rs[0].segments.find((s) => s.level === 2)!
    expect(n.side).toBe(true)
    expect([n.x0, n.x1]).toEqual([0, 30])
    expect(rs[0].segments.find((s) => s.level === 1)!.x1).toBe(0)
    expect(rs[0].segments.find((s) => s.level === 0)!.x0).toBe(-30)
    expect(divergingSideMax(rs)).toBe(30)
    expect(divergingExtent(rs)).toBe(70)
    const even = divergingRows([{ label: 'x', counts: [1, 1, 2, null] }], 4)[0]
    expect(even.neutral).toBe(0)
    expect(even.segments.find((s) => s.level === 2)!.x0).toBe(0)
    expect(even.segments.find((s) => s.level === 1)!.x1).toBe(0)
    expect(rs[2].total).toBe(0)
    expect(rs[2].segments.every((s) => s.share === 0)).toBe(true)
  })

  it('排序：正面、負面、指定級、穩定', () => {
    const rs = divergingRows(DATA, 5)
    expect(sortDivergingRows(rs, 'none').map((r) => r.label)).toEqual(['Q1', 'Q2', 'Q3'])
    expect(sortDivergingRows(rs, 'positive').map((r) => r.label)).toEqual(['Q1', 'Q2', 'Q3'])
    expect(sortDivergingRows(rs, 'negative').map((r) => r.label)).toEqual(['Q2', 'Q1', 'Q3'])
    expect(sortDivergingRows(rs, 'none', 4).map((r) => r.label)).toEqual(['Q1', 'Q2', 'Q3'])
    expect(sortDivergingRows(rs, 'positive', 0).map((r) => r.label)).toEqual(['Q2', 'Q1', 'Q3'])
  })

  it('淨分與兩列比較（b − a）', () => {
    const [q1, q2] = divergingRows(DATA, 5)
    expect(divergingNet(q1)).toBeCloseTo(0.1, 6)
    expect(divergingNet(q2)).toBeCloseTo(-0.5, 6)
    expect(divergingNet({ positive: 0, negative: 0 })).toBe(0)
    const c = compareDivergingRows(q1, q2)
    expect(c.a).toBe('Q1')
    expect(c.b).toBe('Q2')
    expect(c.positiveDiff).toBeCloseTo(-0.2, 6)
    expect(c.negativeDiff).toBeCloseTo(0.4, 6)
    expect(c.neutralDiff).toBeCloseTo(-0.2, 6)
    expect(c.netDiff).toBeCloseTo(-0.6, 6)
  })
})
