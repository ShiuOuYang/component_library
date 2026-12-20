import { describe, expect, it } from 'vitest'
import {
  ternaryGridLine,
  ternaryGroups,
  ternaryGuideEnd,
  ternaryMeans,
  ternaryNormalize,
  ternaryPoints,
  ternaryStep,
  ternaryTicks,
  ternaryXY,
  ternaryZone,
} from '@/components/library'

describe('ternary utils', () => {
  it('換算佔比、略過無效列、群組與隱藏', () => {
    expect(ternaryNormalize(2, 1, 1)).toEqual({ a: 0.5, b: 0.25, c: 0.25 })
    expect(ternaryNormalize(0, 0, 0)).toBeNull()
    expect(ternaryNormalize(-1, 2, 3)).toBeNull()
    const data = [
      { m: 'X', g: 'A', r: 6, i: 3, d: 1 },
      { m: 'Y', g: 'B', r: 1, i: 1, d: 2 },
      { m: 'Z', g: 'A', r: 0, i: 0, d: 0 },
      { m: 'W', g: 'B', r: '4', i: 'x', d: 1 },
    ]
    const pts = ternaryPoints(data, { aField: 'r', bField: 'i', cField: 'd', labelField: 'm', groupField: 'g' })
    expect(pts.map((p) => p.label)).toEqual(['X', 'Y'])
    expect(pts[0]).toMatchObject({ a: 0.6, b: 0.3, c: 0.1, total: 10, group: 'A', key: 'X', index: 0 })
    expect(pts[0].raw).toEqual({ a: 6, b: 3, c: 1 })
    expect(ternaryPoints(data, { aField: 'r', bField: 'i', cField: 'd', groupField: 'g', hidden: ['A'] }).map((p) => p.label)).toEqual(['2'])
    expect(ternaryGroups(data, 'g')).toEqual(['A', 'B'])
    expect(ternaryGroups(data, undefined)).toEqual([])
    const means = ternaryMeans(pts)
    expect(means.map((m) => m.group)).toEqual(['A', 'B'])
    expect(means[1].c).toBeCloseTo(0.5)
  })

  it('座標、格線、讀數輔助線、刻度與區域', () => {
    const h = (100 * Math.sqrt(3)) / 2
    expect(ternaryXY({ a: 1, b: 0, c: 0 }, 100)).toEqual({ x: 50, y: 0 })
    const b = ternaryXY({ a: 0, b: 1, c: 0 }, 100)
    expect(b.x).toBe(0)
    expect(b.y).toBeCloseTo(h)
    expect(ternaryXY({ a: 0, b: 0, c: 1 }, 100).x).toBe(100)
    // a 的刻度在左邊（c = 0）、b 在底邊（a = 0）、c 在右邊（b = 0）
    expect(ternaryGridLine('a', 0.4)[0]).toEqual({ a: 0.4, b: 0.6, c: 0 })
    expect(ternaryGridLine('b', 0.4)[0].a).toBe(0)
    expect(ternaryGridLine('c', 0.4)[0].b).toBe(0)
    expect(ternaryGuideEnd({ a: 0.5, b: 0.3, c: 0.2 }, 'c')).toEqual({ a: 0.8, b: 0, c: 0.2 })
    expect(ternaryTicks(0.25)).toEqual([0.25, 0.5, 0.75])
    expect(ternaryTicks(0)).toEqual([0.2, 0.4, 0.6, 0.8])
    const z = ternaryZone('a', 0.8)
    expect(z[0]).toEqual({ a: 1, b: 0, c: 0 })
    expect(z[1].a).toBe(0.8)
    expect(z[1].b).toBeCloseTo(0.2)
    expect(z[2].c).toBeCloseTo(0.2)
    expect(ternaryZone('c', 2)[1]).toEqual({ a: 0, b: 0, c: 1 })
  })

  it('鍵盤移動：往該方向找最近的點', () => {
    const xy = [
      { x: 50, y: 50 },
      { x: 80, y: 52 },
      { x: 60, y: 10 },
      { x: 20, y: 90 },
      { x: 120, y: 50 },
    ]
    expect(ternaryStep(xy, 0, 'right')).toBe(1)
    expect(ternaryStep(xy, 1, 'right')).toBe(4)
    expect(ternaryStep(xy, 4, 'right')).toBe(4)
    expect(ternaryStep(xy, 0, 'up')).toBe(2)
    expect(ternaryStep(xy, 0, 'down')).toBe(3)
    expect(ternaryStep(xy, 0, 'left')).toBe(3)
    expect(ternaryStep(xy, 2, 'last')).toBe(4)
    expect(ternaryStep(xy, 2, 'first')).toBe(0)
    expect(ternaryStep([], 0, 'up')).toBe(0)
  })
})
