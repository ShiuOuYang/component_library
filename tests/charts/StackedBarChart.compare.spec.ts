import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import StackedBarChart from '@/components/library/charts/StackedBarChart.vue'
import { baseFirst, stackCompare, stackLayout } from '@/components/library'

const DATA = [
  { day: 'D1', a: 10, b: 5, c: 5 },
  { day: 'D2', a: 4, b: 16, c: 0 },
  { day: 'D3', a: 6, b: 2, c: 12 },
]
const SERIES = [
  { key: 'a', label: '空焊' },
  { key: 'b', label: '短路' },
  { key: 'c', label: '偏移' },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(StackedBarChart, { props: { data: DATA, categoryField: 'day', series: SERIES, width: 600, height: 300, ...props }, attachTo: document.body }))
const seg = (cat: string, s: string) => w!.find(`[data-category="${cat}"] [data-segment="${s}"]`)
const bottom = (cat: string, s: string) => Number(seg(cat, s).attributes('y')) + Number(seg(cat, s).attributes('height'))
const items = () => w!.findAll('[data-compare-item]').map((e) => e.text())

describe('StackedBarChart 底層系列、模式切換與比較', () => {
  it('工具函式', () => {
    expect(baseFirst(['x', 'y', 'z'], (s) => s, 'z')).toEqual(['z', 'x', 'y'])
    expect(baseFirst(['x', 'y'], (s) => s, 'q')).toEqual(['x', 'y'])
    const l = stackLayout(DATA, { categoryField: 'day', series: SERIES, base: 'c' })
    expect(l[0].segments.map((s) => [s.series, s.y0, s.y1, s.seriesIndex])).toEqual([
      ['c', 0, 5, 2],
      ['a', 5, 15, 0],
      ['b', 15, 20, 1],
    ])
    const r = stackCompare(l[0], l[1])
    expect(r.total).toBe(0)
    expect(r.items.map((d) => [d.series, d.diff])).toEqual([
      ['b', 11],
      ['a', -6],
      ['c', -5],
    ])
    expect(r.items[0].shareDiff).toBeCloseTo(0.55)
  })

  it('選取一段後移到最底層：每欄都從 0 開始，資料表欄位跟著對齊', async () => {
    mountIt({ rebaseable: true, selected: { category: 'D1', series: 'b' } })
    expect(bottom('D1', 'b')).not.toBeCloseTo(bottom('D2', 'b'))
    await w!.find('[data-to-base]').trigger('click')
    expect(w!.emitted('update:baseSeries')).toEqual([['b']])
    expect(bottom('D1', 'b')).toBeCloseTo(bottom('D2', 'b'))
    expect(bottom('D1', 'b')).toBeCloseTo(bottom('D3', 'b'))
    expect(w!.find('[data-to-base]').exists()).toBe(false)
    expect(w!.find('[data-base-text]').text()).toContain('最底層：短路')
    const cells = (sel: string) => w!.find(sel).findAll('th, td').map((e) => e.text())
    expect(cells('.sr-only thead tr')).toEqual(['類別', '短路', '空焊', '偏移', '合計'])
    expect(cells('.sr-only tbody tr')).toEqual(['D1', '5', '10', '5', '20'])
    // 圖例順序不變
    expect(w!.findAll('[data-series]').map((b) => b.attributes('data-series'))).toEqual(['a', 'b', 'c'])
    await w!.find('[data-reset-base]').trigger('click')
    expect(w!.emitted('update:baseSeries')![1]).toEqual([null])
  })

  it('比較兩個類別：各系列增減、其他欄淡化；比例模式改列占比變化', async () => {
    mountIt({ comparable: true, modeSwitchable: true, unit: '件' })
    await w!.find('[data-compare-from]').setValue('D1')
    expect(w!.emitted('update:compare')).toBeUndefined()
    await w!.find('[data-compare-to]').setValue('D3')
    expect(w!.emitted('update:compare')).toEqual([[['D1', 'D3']]])
    expect(w!.find('[data-compare-total]').text()).toBe('D1 → D3：合計 0 件')
    expect(items()).toEqual(['偏移 +7 件', '空焊 −4 件', '短路 −3 件'])
    expect(w!.findAll('[data-faded]').map((g) => g.attributes('data-category'))).toEqual(['D2'])
    await w!.find('[data-mode="percent"]').trigger('click')
    expect(w!.emitted('update:mode')).toEqual([['percent']])
    expect(w!.find('[data-compare-total]').text()).toBe('D1 → D3：占比變化')
    expect(items()[0]).toBe('偏移 +35.0 個百分點')
    await w!.find('[data-clear-compare]').trigger('click')
    expect(w!.emitted('update:compare')![1]).toEqual([null])
    expect(w!.find('[data-faded]').exists()).toBe(false)
  })
})
