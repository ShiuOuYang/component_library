import { describe, expect, it } from 'vitest'
import { buildCandles, candleBreaches, candleDomain, candleMovingAverage, candlesFromSeries, widestCandle } from '@/components/library/charts/utils/candlestick'

const F = { periodField: 'd', openField: 'o', highField: 'h', lowField: 'l', closeField: 'c' }

describe('candlestick', () => {
  it('每期一列：高低擴到包含開收、缺值略過、變化與方向、超出界限', () => {
    const cs = buildCandles(
      [
        { d: '1', o: 10, h: 12, l: 9, c: 11 },
        { d: '2', o: 11, h: 10, l: 13, c: 10 },
        { d: '3', o: 10, h: 15, l: 7, c: 10 },
        { d: '4', o: 'x', h: 1, l: 1, c: 1 },
        { d: '5', o: 10, h: 10.5, l: 9.5, c: 10.4 },
      ],
      F,
      { upper: 14, lower: 8 }
    )
    expect(cs.map((c) => [c.key, c.open, c.high, c.low, c.close, c.change, c.direction, c.breach])).toEqual([
      ['1', 10, 12, 9, 11, null, 'up', null],
      ['2', 11, 13, 10, 10, -1, 'down', null],
      ['3', 10, 15, 7, 10, 0, 'flat', 'both'],
      ['5', 10, 10.5, 9.5, 10.4, 0.40000000000000036, 'up', null],
    ])
    expect(cs[3].index).toBe(3)
    expect(candleBreaches(cs)).toEqual({ upper: 1, lower: 1 })
    expect(widestCandle(cs)?.key).toBe('3')
    expect(widestCandle([])).toBeNull()
  })

  it('由原始量測彙總：開 = 第一筆、收 = 最後一筆、筆數；可指定期別順序', () => {
    const raw = [
      { p: 'A', v: 5 },
      { p: 'B', v: 9 },
      { p: 'A', v: 7 },
      { p: 'A', v: 3 },
      { p: 'B', v: 'x' },
      { p: 'B', v: 8 },
      { p: 'C', v: 20 },
    ]
    const cs = candlesFromSeries(raw, { periodField: 'p', valueField: 'v' }, { upper: 15 })
    expect(cs.map((c) => [c.key, c.open, c.high, c.low, c.close, c.count, c.breach])).toEqual([
      ['A', 5, 7, 3, 3, 3, null],
      ['B', 9, 9, 8, 8, 2, null],
      ['C', 20, 20, 20, 20, 1, 'upper'],
    ])
    expect(candlesFromSeries(raw, { periodField: 'p', valueField: 'v', periods: ['C', 'Z', 'A'] }).map((c) => c.key)).toEqual(['C', 'A'])
  })

  it('移動平均、數值範圍', () => {
    const cs = candlesFromSeries([1, 2, 3, 4, 5].map((v, i) => ({ p: String(i), v })), { periodField: 'p', valueField: 'v' })
    expect(candleMovingAverage(cs, 3)).toEqual([null, null, 2, 3, 4])
    expect(candleMovingAverage(cs, 1)).toEqual([null, null, null, null, null])
    const [lo, hi] = candleDomain(cs, [10, null])
    expect(lo).toBeLessThan(1)
    expect(hi).toBeGreaterThan(10)
    expect(candleDomain([])).toEqual([0, 1])
  })
})
