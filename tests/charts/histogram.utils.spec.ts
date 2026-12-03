import { describe, expect, it } from 'vitest'
import { binHeight, densityCurve, histogramBins, histogramStats, niceBinWidth, rawBinWidth } from '@/components/library/charts/utils/histogram'

describe('histogram utils', () => {
  it('好讀的組寬', () => {
    expect(niceBinWidth(0.13)).toBeCloseTo(0.2, 10)
    expect(niceBinWidth(3)).toBe(5)
    expect(niceBinWidth(0.25)).toBe(0.25)
    expect(niceBinWidth(2.2)).toBe(2.5)
    expect(niceBinWidth(7)).toBe(10)
    expect(niceBinWidth(10)).toBe(10)
    expect(niceBinWidth(0)).toBe(1)
    expect(niceBinWidth(Infinity)).toBe(1)
  })

  it('組寬規則', () => {
    const xs = [1, 2, 3, 4, 5, 6, 7, 8]
    expect(rawBinWidth(xs, 'sturges')).toBeCloseTo(7 / 4, 10)
    expect(rawBinWidth(xs, 'fd')).toBeCloseTo(2 * 3.5 * 0.5, 10)
    expect(rawBinWidth(xs)).toBeCloseTo(3.5, 10)
    expect(rawBinWidth(xs, 'scott')).toBeGreaterThan(0)
    // IQR 為 0：退回 sturges
    expect(rawBinWidth([1, 1, 1, 1, 1, 1, 1, 9], 'fd')).toBeCloseTo(2, 10)
    expect(rawBinWidth([5])).toBe(1)
    expect(rawBinWidth([5, 5, NaN])).toBe(1)
  })

  it('分組：最後一格含上界、多組共用、範圍外另計', () => {
    const r = histogramBins(
      [
        { name: 'a', values: [0, 1, 2, 3, 4, 10, NaN] },
        { name: 'b', values: [9, 9.5, -3] },
      ],
      { width: 2, range: [0, 10] },
    )
    expect(r.width).toBe(2)
    expect(r.bins.map((b) => [b.x0, b.x1])).toEqual([[0, 2], [2, 4], [4, 6], [6, 8], [8, 10]])
    expect(r.bins.map((b) => b.counts)).toEqual([[2, 0], [2, 0], [1, 0], [0, 0], [1, 2]])
    expect(r.totals).toEqual([6, 2])
    expect(r.outside).toEqual([0, 1])
    // 組數 → 好讀的組寬；組界從組寬的整數倍開始
    const c = histogramBins([{ name: 'a', values: [1.3, 11.2] }], { count: 4 })
    expect(c.width).toBe(2.5)
    expect(c.bins[0].x0).toBe(0)
    // 全部相同
    const same = histogramBins([{ name: 'a', values: [5, 5] }])
    expect(same.bins.reduce((s, b) => s + b.counts[0], 0)).toBe(2)
    // 組數上限
    const many = histogramBins([{ name: 'a', values: [0, 1000] }], { width: 0.01, maxBins: 50 })
    expect(many.bins.length).toBeLessThanOrEqual(50)
    // 沒有資料
    expect(histogramBins([{ name: 'a', values: [] }])).toMatchObject({ bins: [], width: 1, totals: [0] })
    expect(histogramBins([{ name: 'a', values: [NaN] }], { width: 3 }).width).toBe(3)
  })

  it('高度：筆數、百分比、密度', () => {
    expect(binHeight(5, 20, 2, 'count')).toBe(5)
    expect(binHeight(5, 20, 2, 'percent')).toBe(25)
    expect(binHeight(5, 20, 2, 'density')).toBeCloseTo(0.125, 10)
    expect(binHeight(5, 0, 2, 'percent')).toBe(0)
  })

  it('統計與密度曲線', () => {
    const st = histogramStats([{ name: 'a', values: [1, 2, 3, NaN] }, { name: 'b', values: [] }])
    expect(st[0]).toMatchObject({ name: 'a', n: 3, mean: 2, median: 2, min: 1, max: 3 })
    expect(st[1]).toBeNull()
    const xs = Array.from({ length: 200 }, (_, i) => Math.sin(i) * 3 + 10)
    const density = densityCurve(xs, 0.5, 'density')
    expect(density).toHaveLength(80)
    const area = density.reduce((s, p, i) => (i ? s + ((p.y + density[i - 1].y) / 2) * (p.x - density[i - 1].x) : 0), 0)
    expect(area).toBeGreaterThan(0.8)
    // count 模式 = 密度 × n × 組寬
    expect(densityCurve(xs, 0.5, 'count')[10].y).toBeCloseTo(density[10].y * 200 * 0.5, 8)
    expect(densityCurve(xs, 0.5, 'percent')[10].y).toBeCloseTo(density[10].y * 50, 8)
    expect(densityCurve([], 1, 'count')).toEqual([])
  })
})
