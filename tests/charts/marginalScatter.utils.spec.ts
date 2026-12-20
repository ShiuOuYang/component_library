import { describe, expect, it } from 'vitest'
import { inBrush, marginalBins, marginalFit, marginalPoints } from '@/components/library/charts/utils/marginalScatter'

describe('marginalScatter utils', () => {
  it('整理點：x、y 都要是數字；標籤與分組', () => {
    const pts = marginalPoints(
      [{ id: 'A', x: 1, y: '2', g: 'L1' }, { x: 'n', y: 3 }, { x: 4 }, { x: 5, y: 6 }],
      { xField: 'x', yField: 'y', labelField: 'id', groupField: 'g' }
    )
    expect(pts).toHaveLength(2)
    expect(pts[0]).toMatchObject({ index: 0, x: 1, y: 2, label: 'A', group: 'L1' })
    expect(pts[1]).toMatchObject({ index: 3, label: '4', group: '' })
  })

  it('迴歸線；x 沒有變異時為 null', () => {
    const f = marginalFit([0, 1, 2, 3].map((x) => ({ x, y: 2 * x + 1 })))!
    expect(f.slope).toBeCloseTo(2)
    expect(f.intercept).toBeCloseTo(1)
    expect(marginalFit([{ x: 1, y: 1 }, { x: 1, y: 2 }])).toBeNull()
    expect(marginalFit([{ x: 1, y: 1 }])).toBeNull()
  })

  it('框選範圍含邊界，起點終點順序不拘', () => {
    const b = { x: [5, 1] as [number, number], y: [0, 2] as [number, number] }
    expect(inBrush({ x: 1, y: 2 }, b)).toBe(true)
    expect(inBrush({ x: 3, y: 1 }, b)).toBe(true)
    expect(inBrush({ x: 6, y: 1 }, b)).toBe(false)
    expect(inBrush({ x: 3, y: 1 }, null)).toBe(false)
  })

  it('分箱：最後一箱含右端點、範圍外略過、框選個數', () => {
    const pts = marginalPoints(
      [0, 4.9, 5, 10, -1].map((x, i) => ({ x, y: i })),
      { xField: 'x', yField: 'y' }
    )
    const bins = marginalBins(pts, 'x', [0, 5, 10], new Set([1, 3]))
    expect(bins.map((b) => b.count)).toEqual([2, 2])
    expect(bins[0].indices).toEqual([0, 1])
    expect(bins.map((b) => b.selected)).toEqual([1, 1])
    expect(marginalBins(pts, 'y', [0, 2, 4]).map((b) => b.count)).toEqual([2, 3])
    expect(marginalBins(pts, 'x', [0])).toEqual([])
  })
})
