import { describe, expect, it } from 'vitest'
import { dotDomain, dotPlotRows, dotStep, inferDotSeries, widestRow } from '@/components/library/charts/utils/dotPlot'

const DATA = [
  { line: 'A', e: 1, m: 3, n: 2 },
  { line: 'B', e: 4, m: null, n: 5 },
  { line: 'C', e: 2, m: 2.5, n: 9 },
  { line: 'D', e: null, m: null, n: null },
]

describe('dotPlot 工具', () => {
  it('dotPlotRows：依數值排序點、差距與平均，略過缺值', () => {
    expect(inferDotSeries(DATA, 'line').map((s) => s.key)).toEqual(['e', 'm', 'n'])
    const r = dotPlotRows(DATA, { categoryField: 'line' })
    expect(r[0].values.map((v) => v.series)).toEqual(['e', 'n', 'm'])
    expect(r[0]).toMatchObject({ min: 1, max: 3, range: 2, mean: 2 })
    expect(r[1].values).toHaveLength(2)
    expect(r[3]).toMatchObject({ min: null, max: null, range: 0, mean: null })
    expect(widestRow(r)!.key).toBe('C')
  })

  it('排序與隱藏系列', () => {
    const key = (o: Parameters<typeof dotPlotRows>[1]) => dotPlotRows(DATA, { categoryField: 'line', ...o }).map((r) => r.key)
    expect(key({ sort: 'range-desc' })).toEqual(['C', 'A', 'B', 'D'])
    expect(key({ sort: 'max-desc' })).toEqual(['C', 'B', 'A', 'D'])
    expect(key({ sort: 'min-asc' })).toEqual(['A', 'C', 'B', 'D'])
    expect(key({ sort: 'series:e' })).toEqual(['B', 'C', 'A', 'D'])
    const h = dotPlotRows(DATA, { categoryField: 'line', hidden: ['n'] })
    expect(h[2].range).toBe(0.5)
    expect(h[2].values[1].seriesIndex).toBe(1)
  })

  it('dotDomain 含參考值並留邊；dotStep', () => {
    const r = dotPlotRows(DATA, { categoryField: 'line' })
    const [lo, hi] = dotDomain(r)
    expect(lo).toBeCloseTo(0.6)
    expect(hi).toBeCloseTo(9.4)
    expect(dotDomain(r, 20)[1]).toBeCloseTo(20.95)
    expect(dotDomain([])).toEqual([0, 1])
    expect(dotDomain(dotPlotRows([{ c: 'a', v: 5 }], { categoryField: 'c' }))).toEqual([4.5, 5.5])
    // A 的 m（位置 2）往下：B 沒有 m，停在最接近的位置
    expect(dotStep(r, 0, 2, 'down')).toEqual({ r: 1, d: 1 })
    expect(dotStep(r, 0, 1, 'down')).toEqual({ r: 1, d: 1 })
    expect(dotStep(r, 0, 0, 'up')).toEqual({ r: 0, d: 0 })
    expect(dotStep(r, 0, 2, 'right')).toEqual({ r: 0, d: 2 })
    expect(dotStep(r, 0, 2, 'left')).toEqual({ r: 0, d: 1 })
    expect(dotStep(r, 1, 0, 'last').r).toBe(3)
  })
})
