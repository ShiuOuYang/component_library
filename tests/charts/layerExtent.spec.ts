import { describe, expect, it } from 'vitest'
import { autoYDomain, axisSpace, layersWhole, layersYExtent, stackStart } from '@/components/library/charts/utils/layerExtent'
import { zoomedYDomain } from '@/components/library/charts/composables/faceChart/facetCursor'
import type { ChartDatum, ChartLayer } from '@/components/library/charts/types/chart.types'

const line = (ys: unknown[], extra: Partial<ChartLayer> = {}): ChartLayer => ({ type: 'line', data: ys.map((y, x) => ({ x, y })), xValue: (d) => d.x as number, yValue: (d) => d.y as number, ...extra })
const stack = (rows: ChartDatum[], extra: Partial<ChartLayer> = {}): ChartLayer => ({ type: 'stacked-bar', data: rows, xValue: (d) => d.x as number, stackKeys: ['a', 'b', 'c'], ...extra })

describe('圖層的 Y 範圍', () => {
  it('好幾個圖層一起看；空值不當成 0', () => {
    expect(layersYExtent([line([5, null, undefined, '', 9]), line([7, 12])])).toEqual([5, 12])
    expect(layersYExtent([line([null, NaN])])).toBeNull()
    expect(layersYExtent([])).toBeNull()
  })

  it('堆疊長條正負分開疊；缺的那一段當作沒有', () => {
    expect(layersYExtent([stack([{ x: 1, a: 5, b: -3, c: 2 }, { x: 2, a: -1, b: -4 }])])).toEqual([-5, 7])
    expect(layersYExtent([stack([{ x: 1, a: 3, b: 4 }])]), '從 0 往上疊，含 0').toEqual([0, 7])
    expect(layersYExtent([stack([{ x: 1 }], { stackKeys: undefined })])).toEqual([0, 0])
  })

  it('positive：只看正值；沒有取值函式的圖層與參考線不算', () => {
    expect(layersYExtent([line([-5, 0, 3, 40])], true)).toEqual([3, 40])
    expect(layersYExtent([line([-5, 0])], true)).toBeNull()
    expect(layersYExtent([line([1], { yValue: undefined }), { type: 'trigger-line' }])).toBeNull()
  })
})

describe('數值是不是都是整數', () => {
  it('每個圖層的每一筆都要看；空值略過', () => {
    expect(layersWhole([line([1, null, 3]), line([0, -2])])).toBe(true)
    expect(layersWhole([line([1, 3]), line([0.5])])).toBe(false)
    expect(layersWhole([])).toBe(true)
    expect(layersWhole([line([0.5], { yValue: undefined }), { type: 'trigger-line' }]), '沒有取值函式的不算').toBe(true)
  })

  it('堆疊長條看每一段，不是看總和', () => {
    expect(layersWhole([stack([{ x: 1, a: 3, b: 4 }])])).toBe(true)
    expect(layersWhole([stack([{ x: 1, a: 2.5, b: 1.5 }])])).toBe(false)
    expect(layersWhole([stack([{ x: 1, a: 2.5 }], { stackKeys: undefined })])).toBe(true)
  })
})

describe('堆疊的一段從哪裡開始', () => {
  const row = { a: 5, b: -3, c: 2, d: -1 }
  const keys = ['a', 'b', 'c', 'd']
  it('正的疊在前面正的上面，負的疊在前面負的下面', () => {
    expect(keys.map((k) => stackStart(row, keys, k))).toEqual([0, 0, 5, -3])
  })
})

describe('沒有指定時的 Y 範圍', () => {
  it('一般：含 0，遠離 0 的那一側留 10%', () => {
    expect(autoYDomain([line([10, 30])])).toEqual([0, 33])
    expect(autoYDomain([line([-20, 30])])).toEqual([-25, 35])
    expect(autoYDomain([line([0, 0])])).toEqual([0, 1])
    expect(autoYDomain([line([])])).toBeUndefined()
  })

  it('對數軸：從正值算起，兩端各留一點；只有一個值時上下各一倍', () => {
    const [lo, hi] = autoYDomain([line([0, 1, 1000])], 'log')!
    expect(lo).toBeCloseTo(1 / 1000 ** 0.05)
    expect(hi).toBeCloseTo(1000 * 1000 ** 0.05)
    expect(autoYDomain([line([8])], 'log')).toEqual([4, 16])
    expect(autoYDomain([line([-3, 0])], 'log'), '沒有正值，畫不出來').toBeUndefined()
  })

  it('時間軸：不從 1970 年開始', () => {
    const t = Date.UTC(2026, 0, 1)
    expect(autoYDomain([line([new Date(t), new Date(t + 1000)])], 'time')).toEqual([t - 50, t + 1050])
  })
})

describe('在畫面上等距的空間換算', () => {
  it.each([
    ['linear', [-3, 0, 250]],
    ['log', [0.01, 1, 250]],
    ['sqrt', [-9, 0, 250]],
    ['symlog', [-9, 0, 250]],
  ])('%s：換過去再換回來是同一個數', (type, values) => {
    const { to, from } = axisSpace(type as string)
    for (const v of values as number[]) expect(from(to(v))).toBeCloseTo(v, 8)
  })

  it('對數軸：每一個 10 倍等距', () => {
    const { to } = axisSpace('log')
    expect(to(100) - to(10)).toBeCloseTo(to(1000) - to(100))
  })
})

describe('分面框選後的 Y 範圍', () => {
  it('範圍內有負值時往下延伸；對數軸從正值算起', () => {
    expect(zoomedYDomain([line([100, -5, 5, 100])], 'left', [1, 2], 'linear')).toEqual([-6, 6])
    const [lo] = zoomedYDomain([line([1, 10, 100, 1])], 'left', [1, 2], 'linear', 'log')!
    expect(lo).toBeGreaterThan(8)
    expect(zoomedYDomain([line([1, 10])], 'right', [0, 1], 'linear')).toBeNull()
  })
})
