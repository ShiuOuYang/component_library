import { describe, expect, it } from 'vitest'
import * as d3 from 'd3'
import { LEGEND_ROW_TOUCH, continuousTickText, layoutLegend, legendHeight } from '@/components/library/charts/composables/dualAxis/frameLayout'
import { barSlots, barSpacing, baselineOf, clickPayload, pixelsPerUnit, triggerLineBound } from '@/components/library/charts/composables/dualAxis/helpers'
import { formatReading, layerPaint, layerPaints } from '@/components/library/charts/composables/faceChart/facetHelpers'
import { timeTickFormat } from '@/components/library/charts/utils/timeTicks'
import { zhTW } from '@/components/library/shared/locale'
import { enUS } from '@/components/library/shared/locales/enUS'
import type { ChartDatum, ChartLayer, XScale } from '@/components/library/charts/types/chart.types'

const item = (label: string) => ({ label, color: '#000', type: 'rect' as const })

describe('圖例排列', () => {
  it('依文字寬度排，兩項之間固定間隔（原本每項固定 100px，長的疊在一起）', () => {
    const [row] = layoutLegend([item('產量'), item('累計不良率')], 400)
    // 色塊 20 + 文字（每個中文字 14）
    expect(row.items.map((i) => i.x)).toEqual([0, 48 + 16])
    expect(row.width).toBe(48 + 16 + 90)
  })

  it('放不下就換行；單獨一項也放不下時截短', () => {
    const rows = layoutLegend([item('產量'), item('計畫產量'), item('非常非常非常長的系列名稱')], 150)
    expect(rows.map((r) => r.items.map((i) => i.text))).toEqual([['產量', '計畫產量'], ['非常非常非常長的…']])
    for (const r of rows) expect(r.width).toBeLessThanOrEqual(150)
    expect(layoutLegend([], 150)).toEqual([])
  })

  it('前面都一樣的系列，截短後仍分得出是哪一個', () => {
    const rows = layoutLegend([1, 2].map((n) => item(`SMT_LINE_02_REFLOW_OVEN_${n}`)), 150)
    expect(rows.flatMap((r) => r.items.map((i) => i.text))).toEqual([1, 2].map((n) => expect.stringMatching(new RegExp(`^….*_${n}$`))))
  })

  it('高度：沒有圖例為 0，之後每列 20（可以用手指點時 24）', () => {
    expect([0, 1, 3].map((n) => legendHeight(n))).toEqual([0, 15, 55])
    expect([0, 1, 3].map((n) => legendHeight(n, LEGEND_ROW_TOUCH))).toEqual([0, 15, 63])
  })
})

describe('連續 X 軸', () => {
  it('刻度文字：給了格式就用；時間軸用語系；數值由 d3 決定小數位', () => {
    const lin = d3.scaleLinear().domain([0, 1]) as unknown as XScale
    expect(continuousTickText(lin, 5, null, zhTW)(0.2)).toBe('0.2')
    expect(continuousTickText(lin, 5, ((v: number) => `${v}%`) as never, zhTW)(0.2)).toBe('0.2%')
    const time = d3.scaleTime().domain([new Date(2026, 0, 1), new Date(2026, 0, 2)]) as unknown as XScale
    expect(continuousTickText(time, 5, null, zhTW)(new Date(2026, 0, 1, 14))).toBe('14:00')
  })
})

describe('時間刻度', () => {
  const texts = (locale: typeof zhTW, utc = false) => {
    const f = timeTickFormat(locale, utc)
    const at = (...a: [number, number, number?, number?, number?, number?, number?]) => (utc ? new Date(Date.UTC(...a)) : new Date(...a))
    return [at(2026, 0, 1), at(2026, 8, 1), at(2026, 8, 2), at(2026, 8, 2, 8), at(2026, 8, 2, 20, 5), at(2026, 8, 2, 20, 5, 7), at(2026, 8, 2, 20, 5, 7, 30)].map((d) => f(d))
  }
  it('24 小時制，年、月依語系（原本固定是英文 08 PM、September）', () => {
    expect(texts(zhTW)).toEqual(['2026 年', '9 月', '09/02', '08:00', '20:05', '20:05:07', '.030'])
    expect(texts(enUS)).toEqual(['2026', 'Sep', '09/02', '08:00', '20:05', '20:05:07', '.030'])
  })
  it('utc 比例尺用 UTC 的整點', () => {
    expect(texts(zhTW, true)).toEqual(texts(zhTW))
  })
})

describe('圖層的顏色、長條位置與基準線', () => {
  const layer = (extra: Partial<ChartLayer>): ChartLayer => ({ type: 'bar', data: [{ k: 'A' }, { k: 'B' }], xValue: (d: ChartDatum) => d.k as string, ...extra })

  it('沒指定顏色的長條依順序取色，圖例與提示框用同一個', () => {
    expect(layerPaint(layer({ color: '#123456' }), zhTW, 3)).toBe('#123456')
    expect(layerPaint(layer({}), zhTW, 0)).toBe(d3.schemeCategory10[0])
    expect(layerPaint(layer({}), zhTW, 1)).toBe(d3.schemeCategory10[1])
    expect(layerPaint(layer({ type: 'scatter', color: '#111' }), zhTW)).toBe('#111')
    expect(layerPaint(layer({ type: 'scatter', color: '#111', dotColor: '#222' }), zhTW)).toBe('#222')
    expect(layerPaint(layer({ type: 'line', color: '#111', lineColor: '#333' }), zhTW)).toBe('#333')
    // 並排的順序：先左軸再右軸；折線不佔順序
    expect(layerPaints([layer({ yAxis: 'right' }), layer({ type: 'line' }), layer({})])).toEqual([d3.schemeCategory10[1], '#ef4444', d3.schemeCategory10[0]])
  })

  it('並排的長條平分一格，不重疊；找不到的類別沒有位置', () => {
    const xs = d3.scaleBand<string>().domain(['A', 'B']).range([0, 200]) as unknown as XScale
    const { width, left } = barSlots(xs, [layer({}), layer({})], 0)
    expect(width).toBe(49)
    expect([left('A', 0), left('A', 1), left('B', 0)]).toEqual([0, 50, 100])
    expect(left('Z', 0)).toBeUndefined()
    expect(barSlots(xs, [], 0).width, '沒有長條也不會除以 0').toBe(100)
  })

  it('連續軸以資料點為中心，寬度依全部資料最小的間距', () => {
    const xs = d3.scaleLinear().domain([0, 10]).range([0, 100]) as unknown as XScale
    const layers = [layer({ data: [{ t: 2 }, { t: 4 }], xValue: (d) => d.t as number })]
    const gap = (scale: XScale, type: string) => barSpacing(layers, type) * pixelsPerUnit(scale, type)
    expect(gap(xs, 'linear')).toBe(20)
    const { width, left } = barSlots(xs, layers, gap(xs, 'linear'))
    expect(width).toBe(14)
    expect(left(2, 0)).toBe(13)
    expect(left(NaN, 0)).toBeUndefined()
    const log = d3.scaleLog().domain([1, 100]).range([0, 100]) as unknown as XScale
    expect(gap(log, 'log'), '對數軸').toBeCloseTo(50 * Math.log10(2))
    expect(barSlots(xs, layers, barSpacing([layer({ data: [{ t: 2 }], xValue: (d) => d.t as number })], 'linear')).width, '只有一筆').toBe(24)
  })

  it('基準線：0，或範圍裡離 0 最近的一端', () => {
    const y = (a: number, b: number) => baselineOf(d3.scaleLinear().domain([a, b]).range([100, 0]))
    expect(y(0, 10)).toBe(100)
    expect(y(-10, 10)).toBe(50)
    expect(y(5, 10)).toBe(100)
    expect(y(-10, -5)).toBe(0)
    expect(baselineOf(d3.scaleLog().domain([1, 100]).range([100, 0])), '對數軸沒有 0').toBe(100)
  })
})

describe('事件的內容與讀數', () => {
  it('layer-click：有 seriesKey 才附上（series 是舊名稱）', () => {
    const layer: ChartLayer = { type: 'bar' }
    expect(clickPayload({ rawData: { a: 1 }, layer })).toEqual({ data: { a: 1 }, layer })
    expect(clickPayload({ rawData: { a: 1 }, layer, seriesKey: 's', key: 'k' })).toEqual({ data: { a: 1 }, layer, seriesKey: 's', series: 's', key: 'k' })
  })

  it('參考線的內容：預設水平、左軸', () => {
    const { rawData, layer } = triggerLineBound({ value: 8, label: '下限' })
    expect(rawData).toEqual({ value: 8, label: '下限', type: 'horizontal', yAxis: 'left' })
    expect(layer.type).toBe('trigger-line')
  })

  it('數值取四位有效數字、至少到小數兩位；0.0032 不會變成 0', () => {
    expect([1234.567, 12, 0.0032, 0.123456, -0.05, 0].map((v) => formatReading(v))).toEqual(['1,234.57', '12', '0.0032', '0.1235', '−0.05', '0'])
    expect(formatReading(10000.0023, 0.5), '軸的範圍很窄').toBe('10,000.002')
  })
})
