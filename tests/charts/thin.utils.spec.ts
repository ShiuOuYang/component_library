import { describe, expect, it } from 'vitest'
import { extentOf, maxOf, minOf } from '@/components/library/charts/utils/extent'
import { DRAWN_DOTS, MANY_DOTS, dotBatches, dotLayers, dotPath, dotRadius, dotRows, lineRows } from '@/components/library/charts/utils/thin'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
/** 看起來像亂數、每次都一樣：0～1 */
const noise = (i: number) => Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1)

describe('找最小、最大值', () => {
  it('二十萬筆不會出錯（展開成參數會）', () => {
    const many = range(200_000)
    expect([minOf(many), maxOf(many), extentOf(many)]).toEqual([0, 199_999, [0, 199_999]])
  })

  it('空的：跟 Math.min()、Math.max() 一樣；start 當作多一個值', () => {
    expect([minOf([]), maxOf([]), extentOf([])]).toEqual([Infinity, -Infinity, [Infinity, -Infinity]])
    expect([minOf([3, 5], 0), maxOf([3, 5], 9), maxOf([3, 5], 0)]).toEqual([0, 9, 5])
  })

  it('Set、型別陣列也可以', () => {
    expect(extentOf(new Set([4, -2, 7]))).toEqual([-2, 7])
    expect(maxOf(Float64Array.of(1.5, 2.5))).toBe(2.5)
  })
})

describe('lineRows：線要畫哪幾筆', () => {
  it('兩千筆以下照原樣', () => {
    expect(lineRows(range(2000), range(2000))).toEqual(range(2000))
  })

  it('很多時一欄像素最多四筆，尖峰與斷點都在', () => {
    const n = 50_000
    const px = range(n).map((i) => (i / n) * 500)
    const py = range(n).map(noise)
    py[12_345] = 99
    py[30_000] = NaN
    const rows = lineRows(px, py)
    expect(rows.length).toBeLessThanOrEqual(501 * 4 + 2)
    expect(rows).toContain(12_345)
    expect(rows).toContain(30_000)
    expect(rows).toEqual([...rows].sort((a, b) => a - b))
  })

  it('上緣、下緣一起給：兩邊的尖峰都在，不重複', () => {
    const n = 5000
    const px = range(n).map((i) => (i / n) * 100)
    const [top, bottom] = [range(n).map(noise), range(n).map((i) => 5 + noise(i + 7))]
    top[1111] = -9
    bottom[2222] = 99
    const rows = lineRows(px, top, bottom)
    expect(rows).toContain(1111)
    expect(rows).toContain(2222)
    expect(new Set(rows).size).toBe(rows.length)
    expect(rows.length).toBeLessThan(101 * 8)
  })
})

describe('圓點', () => {
  it('dotRadius：很多時才縮小，越多越小、不小於 1.5；本來就更小的不放大', () => {
    expect(dotRadius(MANY_DOTS, 4)).toBe(4)
    expect(dotRadius(MANY_DOTS * 4, 4)).toBe(2)
    expect(dotRadius(1_000_000, 4)).toBe(1.5)
    expect(dotRadius(1_000_000, 1)).toBe(1)
  })

  it('dotRows：座標不是數字的不畫；可以只給幾筆', () => {
    expect(dotRows([0, NaN, 20, 30], [0, 10, Infinity, 30])).toEqual([0, 3])
    expect(dotRows(range(9), range(9), { rows: [7, 2] })).toEqual([7, 2])
  })

  it('dotRows：超過上限才挑，幾乎疊在一起的留一個，落單的都在', () => {
    const n = 60_000
    const px = range(n).map((i) => noise(i) * 300)
    const py = range(n).map((i) => noise(i + 0.5) * 100)
    px[777] = 900
    const rows = dotRows(px, py)
    expect(rows.length).toBeLessThanOrEqual(DRAWN_DOTS)
    expect(rows).toContain(777)
    expect(dotRows(px, py, { max: n })).toHaveLength(n)
    // 挑掉的那些，2px 之內都有另一個
    const cells = new Set(rows.map((i) => `${Math.floor(px[i] / 2)},${Math.floor(py[i] / 2)}`))
    expect(range(n).every((i) => cells.has(`${Math.floor(px[i] / 2)},${Math.floor(py[i] / 2)}`))).toBe(true)
  })

  it('dotPath：每一點是長度 0 的線段，座標到小數一位；mark 換成別的形狀', () => {
    expect(dotPath([1.234, 5], [2, NaN])).toBe('M1.2,2h0')
    expect(dotPath([1], [2], { mark: 'v8' })).toBe('M1,2v8')
  })
})

describe('依樣子分批', () => {
  const at = range(100)
  it('同一種顏色只有一批，其他欄位照抄', () => {
    expect(dotLayers(at, at, () => ({ color: 'red', group: 'A' }))).toMatchObject([{ color: 'red', group: 'A', key: 'red', rows: at, d: dotPath(at, at) }])
  })

  it('好幾種顏色混在一起時一段一段疊上去，每一點只畫一次', () => {
    const colorOf = (i: number) => 'ABC'[i % 3]
    const batches = dotBatches(at, at, (i) => ({ color: colorOf(i) }))
    expect(batches.flatMap((b) => b.rows).sort((a, b) => a - b)).toEqual(at)
    expect(batches.every((b) => b.rows.every((i) => colorOf(i) === b.color))).toBe(true)
    expect(new Set(batches.map((b) => b.key)).size).toBe(batches.length)
    // 前面的資料在下面：最上面那一種顏色只蓋得到前九段，不是全部
    const order = batches.map((b) => Math.floor(b.rows[0] / 10))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(batches.slice(0, 4).map((b) => b.color)).toEqual(['A', 'B', 'C', 'A'])
  })

  it('淡的在最下面，自己一批', () => {
    const batches = dotBatches(at, at, (i) => ({ color: i % 2 ? 'A' : 'B', dim: i >= 50 }))
    expect(batches.slice(0, 2).map((b) => [b.color, b.dim, b.rows.length])).toEqual([['B', true, 25], ['A', true, 25]])
    expect(batches.slice(2).every((b) => !b.dim)).toBe(true)
  })

  it('rows：只分這幾筆；沒有能畫的不留空的一批', () => {
    expect(dotBatches(at, at, () => ({ color: 'A' }), { rows: [5, 6] })[0].rows).toEqual([5, 6])
    expect(dotBatches([NaN, 1], [0, 1], (i) => ({ color: 'AB'[i] })).map((b) => b.color)).toEqual(['B'])
  })
})
