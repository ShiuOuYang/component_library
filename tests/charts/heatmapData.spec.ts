import { describe, expect, it } from 'vitest'
import { bucketHeatmap, heatmapColorScale, heatmapExtent, readCategory, readValue, type HeatmapAggregate } from '@/components/library/charts/utils/heatmapData'
import { heatmapCellKey } from '@/components/library/charts/utils/heatmapSelection'

describe('讀欄位', () => {
  it('類別一律轉成字串；沒有這個欄位時是空字串', () => {
    expect(readCategory({ x: 3 }, 'x')).toBe('3')
    expect(readCategory({ x: 0 }, 'x')).toBe('0')
    expect(readCategory({ x: null }, 'x')).toBe('')
    expect(readCategory({}, 'x')).toBe('')
  })

  it('空值、非數字是沒有資料；0 與數字字串是有資料', () => {
    expect([null, undefined, '', 'NG', NaN, Infinity].map((v) => readValue({ v }, 'v'))).toEqual([null, null, null, null, null, null])
    expect([0, '0', '12.5', -3].map((v) => readValue({ v }, 'v'))).toEqual([0, 0, 12.5, -3])
  })
})

describe('bucketHeatmap', () => {
  const rows = [
    { wk: 'W1', st: 'A', v: 4 },
    { wk: 'W1', st: 'A', v: '10' },
    { wk: 'W1', st: 'A', v: null },
    { wk: 'W2', st: 'A', v: null },
  ]
  const run = (aggregate: HeatmapAggregate, x = 'W1') => bucketHeatmap(rows, { x: 'wk', y: 'st', value: 'v' }, aggregate).get(heatmapCellKey(x, 'A'))!

  it.each([
    ['last', null],
    ['mean', 7],
    ['sum', 14],
    ['min', 4],
    ['max', 10],
    ['count', 3],
  ] as const)('%s：同一格的好幾列合併成一個數值，空值不算', (aggregate, value) => {
    expect(run(aggregate).value).toBe(value)
    expect(run(aggregate).rows).toEqual(rows.slice(0, 3))
  })

  it('整格都是空值時沒有數值，不是 0；筆數照樣算', () => {
    for (const a of ['last', 'mean', 'sum', 'min', 'max'] as const) expect(run(a, 'W2').value, a).toBeNull()
    expect(run('count', 'W2').value).toBe(1)
  })

  it('last 用最後一列', () => {
    const map = bucketHeatmap([{ x: 'A', y: 'B', value: 1 }, { x: 'A', y: 'B', value: 2 }], { x: 'x', y: 'y', value: 'value' }, 'last')
    expect(map.get(heatmapCellKey('A', 'B'))!.value).toBe(2)
  })
})

describe('heatmapExtent', () => {
  it('最小到最大，空值不算；一個數值都沒有時是 null', () => {
    expect(heatmapExtent([5, null, -2, 9])).toEqual([-2, 9])
    expect(heatmapExtent([null, null])).toBeNull()
    expect(heatmapExtent([])).toBeNull()
  })

  it('全部一樣時往兩邊擴，負數也是最小在前', () => {
    expect(heatmapExtent([10, 10])).toEqual([9, 11])
    expect(heatmapExtent([-10])).toEqual([-11, -9])
    expect(heatmapExtent([0, 0])).toEqual([0, 1])
  })
})

describe('heatmapColorScale', () => {
  const base = { domain: [0, 100] as [number, number], scheme: 'interpolateGreys', range: null, reverse: false }

  it('內建色階 21 個停點，兩端就是範圍的兩端；反轉後對調', () => {
    const { color, stops } = heatmapColorScale(base)
    expect(stops).toHaveLength(21)
    expect([stops[0], stops[20]]).toEqual([{ offset: 0, color: color(0) }, { offset: 100, color: color(100) }])
    const back = heatmapColorScale({ ...base, reverse: true })
    expect([back.color(0), back.color(100)]).toEqual([color(100), color(0)])
    expect(back.stops[0].color).toBe(color(100))
  })

  it('自訂顏色平均分配，優先於色階名稱；只有一個顏色時不用', () => {
    const { color, stops } = heatmapColorScale({ ...base, range: ['#ff0000', '#00ff00', '#0000ff'] })
    expect(stops.map((s) => s.offset)).toEqual([0, 50, 100])
    expect([0, 50, 100].map(color)).toEqual(['rgb(255, 0, 0)', 'rgb(0, 255, 0)', 'rgb(0, 0, 255)'])
    expect(heatmapColorScale({ ...base, range: ['#ff0000'] }).color(0)).toBe(heatmapColorScale(base).color(0))
    const back = heatmapColorScale({ ...base, range: ['#ff0000', '#00ff00', '#0000ff'], reverse: true })
    expect([0, 50, 100].map(back.color)).toEqual(['rgb(0, 0, 255)', 'rgb(0, 255, 0)', 'rgb(255, 0, 0)'])
    expect(back.stops[0].color).toBe('#0000ff')
  })

  it('超出範圍的數值用兩端的顏色', () => {
    for (const range of [null, ['#000000', '#ffffff']]) {
      const { color } = heatmapColorScale({ ...base, range })
      expect([color(-50), color(400)]).toEqual([color(0), color(100)])
    }
    // 循環的色階自己不會停在兩端：超出 20% 會變成另一種顏色
    const rainbow = heatmapColorScale({ ...base, scheme: 'interpolateRainbow' }).color
    expect(rainbow(120)).toBe(rainbow(100))
    expect(rainbow(120)).not.toBe(rainbow(20))
  })

  it('不認得的名稱（包括 d3 裡其他的函式）用預設色階', () => {
    const fallback = heatmapColorScale({ ...base, scheme: 'interpolateRdYlGn' }).color(20)
    for (const scheme of ['nope', 'interpolateNope', 'max', 'scaleLinear']) expect(heatmapColorScale({ ...base, scheme }).color(20), scheme).toBe(fallback)
  })
})
