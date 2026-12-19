import { describe, expect, it } from 'vitest'
import { hexBinOf, hexCenter, hexCountExtent, hexGeometry, hexPath, hexStep, hexbinPixels, hexbinSummary } from '@/components/library/charts/utils/hexbin'

describe('hexbin utils', () => {
  it('格子間距、中心點落回自己那格、靠近邊界時分到最近的中心', () => {
    expect(hexGeometry(10).dx).toBeCloseTo(17.3205, 3)
    expect(hexGeometry(10).dy).toBe(15)
    for (const [i, j] of [[0, 0], [1, 0], [2, 1], [-1, 3], [4, -2]]) {
      const c = hexCenter(i, j, 10)
      expect(hexBinOf(c.x, c.y, 10)).toEqual({ i, j })
      // 中心附近一點點也是同一格
      expect(hexBinOf(c.x + 3, c.y - 3, 10)).toEqual({ i, j })
    }
    // 奇數列往右錯開半格
    expect(hexCenter(0, 1, 10).x).toBeCloseTo(hexGeometry(10).dx / 2)
    // 任意點分到的格子，中心距離不會超過半徑
    for (const [x, y] of [[7.1, 7.4], [13, 11], [25.5, 8], [3, 14.9], [40, 33]]) {
      const { i, j } = hexBinOf(x, y, 10)
      const c = hexCenter(i, j, 10)
      expect(Math.hypot(c.x - x, c.y - y)).toBeLessThanOrEqual(10 + 1e-9)
    }
    expect(Object.is(hexBinOf(-0.1, -0.1, 10).i, 0)).toBe(true)
  })

  it('分格：依點數排序、略過非數值、記下索引；點數範圍與路徑', () => {
    const pts = [
      { x: 1, y: 1 },
      { x: 2, y: -1 },
      { x: 40, y: 0 },
      { x: NaN, y: 0 },
      { x: -1, y: 2 },
      { x: 41, y: 1 },
    ]
    const bins = hexbinPixels(pts, 10)
    expect(bins.map((b) => b.count)).toEqual([3, 2])
    expect(bins[0].key).toBe('0,0')
    expect(bins[0].indices).toEqual([0, 1, 4])
    expect(bins[1].indices).toEqual([2, 5])
    expect(hexCountExtent(bins)).toEqual([2, 3])
    expect(hexCountExtent([])).toEqual([0, 1])
    const d = hexPath(10)
    expect(d.startsWith('M0.00,-10.00L8.66,-5.00')).toBe(true)
    expect(d.endsWith('Z')).toBe(true)
  })

  it('鍵盤移動找那個方向最近的格子；格子裡的點的範圍與平均', () => {
    const c = (i: number, j: number) => ({ ...hexCenter(i, j, 10), i, j })
    const bins = [c(0, 0), c(1, 0), c(3, 0), c(0, 2), c(-1, 0)].map((p, k) => ({ key: `${p.i},${p.j}`, i: p.i, j: p.j, cx: p.x, cy: p.y, indices: [k], count: 1 }))
    expect(hexStep(bins, 0, 'right')).toBe(1)
    expect(hexStep(bins, 1, 'right')).toBe(2)
    expect(hexStep(bins, 2, 'right')).toBe(2)
    expect(hexStep(bins, 0, 'down')).toBe(3)
    expect(hexStep(bins, 0, 'left')).toBe(4)
    expect(hexStep(bins, 0, 'up')).toBe(0)
    expect(hexStep([], 0, 'up')).toBe(-1)
    const vals = [{ x: 1, y: 10 }, { x: 3, y: 20 }, { x: 2, y: 30 }]
    expect(hexbinSummary(vals, [0, 1, 2])).toEqual({ xRange: [1, 3], yRange: [10, 30], xMean: 2, yMean: 20 })
    expect(hexbinSummary(vals, [])).toEqual({ xRange: [0, 0], yRange: [0, 0], xMean: 0, yMean: 0 })
  })
})
