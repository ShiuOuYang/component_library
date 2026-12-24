import { describe, expect, it } from 'vitest'
import { isTimeX, movingAverage, nearestIndex, normalizeSeries, stackBands, toXNumber, xTotals, xUnion, yExtent, zoomSlice } from '@/components/library/charts/utils/timeSeries'

const SERIES = [
  { name: 'A', data: [{ x: 3, y: 30 }, { x: 1, y: 10 }, { x: 2, y: null }, { x: 2, y: 20 }] },
  { name: 'B', data: [{ x: 1, y: 5 }, { x: 4, y: -2 }, { x: 'bad', y: 9 }] },
]

describe('timeSeries utils', () => {
  it('x 型別、正規化（排序、同 x 取最後一筆、壞值略過）、聯集', () => {
    expect(isTimeX([{ name: 'n', data: [{ x: 1, y: 1 }] }])).toBe(false)
    expect(isTimeX([{ name: 't', data: [{ x: '2026-01-01', y: 1 }] }])).toBe(true)
    expect(toXNumber(new Date(Date.UTC(2026, 0, 2)))).toBe(Date.UTC(2026, 0, 2))
    const n = normalizeSeries(SERIES)
    expect(n[0].points).toEqual([{ x: 1, y: 10 }, { x: 2, y: 20 }, { x: 3, y: 30 }])
    expect(n[1].points).toEqual([{ x: 1, y: 5 }, { x: 4, y: -2 }])
    expect(xUnion(n)).toEqual([1, 2, 3, 4])
  })

  it('line / stack / percent 的上下緣、隱藏、合計', () => {
    const n = normalizeSeries(SERIES)
    const xs = xUnion(n)
    const line = stackBands(n, xs, 'line')
    expect(line[0].y1).toEqual([10, 20, 30, null])
    expect(line[0].y0).toEqual([0, 0, 0, null])
    const st = stackBands(n, xs, 'stack')
    expect(st[1].y0).toEqual([10, 20, 30, 0])
    expect(st[1].y1).toEqual([15, 20, 30, 0])
    expect(st[1].raw).toEqual([5, null, null, -2])
    const pc = stackBands(n, xs, 'percent')
    expect(pc[0].y1[0]).toBeCloseTo(10 / 15)
    expect(pc[1].y1[0]).toBe(1)
    expect(pc[0].y1[3]).toBe(0)
    const hid = stackBands(n, xs, 'stack', new Set(['A']))
    expect(hid[0].y1).toEqual([null, null, null, null])
    // 顯示中的線（只剩 B）在 x1、x2 都沒有值 → 斷開；x3 的 -2 仍是值（疊 0）
    expect(hid[1].y1).toEqual([5, null, null, 0])
    expect(hid[1].y0).toEqual([0, null, null, 0])
    expect(xTotals(st, xs)).toEqual([15, 20, 30, 0])
    expect(xTotals(hid, xs)).toEqual([5, 0, 0, 0])
  })

  it('y 範圍、最近索引、縮放區間', () => {
    const n = normalizeSeries(SERIES)
    const xs = xUnion(n)
    expect(yExtent(stackBands(n, xs, 'line'), 'line')).toEqual([-2, 30])
    expect(yExtent(stackBands(n, xs, 'line'), 'line', [50])).toEqual([-2, 50])
    // 全為正值時 line 不從 0 開始，area 從 0 開始
    const pos = normalizeSeries([{ name: 'T', data: [{ x: 0, y: 21 }, { x: 1, y: 23 }] }])
    expect(yExtent(stackBands(pos, xUnion(pos), 'line'), 'line')).toEqual([21, 23])
    expect(yExtent(stackBands(pos, xUnion(pos), 'area'), 'area')).toEqual([0, 23])
    expect(yExtent(stackBands(n, xs, 'stack'), 'stack')).toEqual([0, 30])
    expect(yExtent([], 'percent')).toEqual([0, 1])
    expect(yExtent([], 'line')).toEqual([0, 1])
    expect(yExtent([{ name: 'x', y0: [0], y1: [5], raw: [5] }], 'line')).toEqual([0, 5.5])
    expect(nearestIndex([1, 2, 4, 8], 5.9)).toBe(2)
    expect(nearestIndex([1, 2, 4, 8], 6.1)).toBe(3)
    expect(nearestIndex([1, 2, 4, 8], -3)).toBe(0)
    expect(nearestIndex([], 1)).toBe(-1)
    expect(zoomSlice([1, 2, 3, 4, 5, 6], [2.5, 4.5])).toEqual([1, 4])
    expect(zoomSlice([1, 2, 3, 4, 5, 6], [4.5, 2.5])).toEqual([1, 4])
    expect(zoomSlice([1, 2, 3], null)).toEqual([0, 2])
    expect(zoomSlice([1, 2, 3], [5, 6])).toBeNull()
    expect(zoomSlice([], null)).toBeNull()
  })
})

describe('movingAverage', () => {
  it('往前看 window 筆的平均；缺的不算，有效的不到一半時是 null', () => {
    expect(movingAverage([1, 2, 3, 4, 5], 3)).toEqual([null, 1.5, 2, 3, 4])
    expect(movingAverage([2, null, 4, null, null, 8], 3)).toEqual([null, null, 3, null, null, null])
    expect(movingAverage([4, null, 8, 12], 2)).toEqual([4, null, 8, 10])
  })

  it('window 是 1 以下時照原樣，另外複製一份', () => {
    const values = [1, null, 3]
    expect(movingAverage(values, 1)).toEqual(values)
    expect(movingAverage(values, 0)).not.toBe(values)
  })
})
