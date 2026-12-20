import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import StackedBarChart from '@/components/library/charts/StackedBarChart.vue'
import type { StackedBarSegmentEvent } from '@/components/library'

const DATA = [
  { day: 'D1', a: 10, b: 5, c: 5 },
  { day: 'D2', a: 4, b: 8, c: 0 },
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
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const seg = (cat: string, s: string) => w!.find(`[data-category="${cat}"] [data-segment="${s}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })
const h = (cat: string, s: string) => Number(seg(cat, s).attributes('height'))
const y = (cat: string, s: string) => Number(seg(cat, s).attributes('y'))

describe('StackedBarChart', () => {
  it('每個類別一欄、系列往上疊、合計標籤、圖例合計、摘要與資料表', () => {
    mountIt({ title: '不良', unit: '件' })
    expect(w!.findAll('[data-category]')).toHaveLength(3)
    expect(w!.findAll('[data-segment]')).toHaveLength(9)
    // 第一段在最下面，第二段疊在上面
    expect(y('D1', 'b') + h('D1', 'b')).toBeCloseTo(y('D1', 'a'), 0)
    expect(h('D1', 'a')).toBeCloseTo(h('D1', 'b') * 2, 0)
    expect(w!.findAll('[data-total-label]').map((t) => t.text())).toEqual(['20', '12', '20'])
    expect(w!.findAll('[data-series]').map((b) => b.text())).toEqual(['空焊 20', '短路 15', '偏移 17'])
    expect(w!.findAll('[data-x-label]').map((t) => t.text())).toEqual(['D1', 'D2', 'D3'])
    expect(plot().attributes('aria-label')).toBe('不良：3 個類別、3 個系列，合計最高為 D1（20 件）。可用左右鍵換類別、上下鍵換系列，Enter 選取，Esc 關閉')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[0]).toEqual(['D1', '10 件', '5 件', '5 件', '20 件'])
  })

  it('percent 每欄一樣高；grouped 並排、從 0 開始', async () => {
    mountIt({ mode: 'percent' })
    const colH = (cat: string) => SERIES.reduce((a, s) => a + h(cat, s.key), 0)
    expect(colH('D1')).toBeCloseTo(colH('D2'), 0)
    expect(w!.findAll('[data-total-label]')).toHaveLength(0)
    expect(w!.findAll('[data-y-tick]').at(-1)!.text()).toBe('100%')
    await w!.setProps({ mode: 'grouped' })
    expect(Number(seg('D1', 'b').attributes('x'))).toBeGreaterThan(Number(seg('D1', 'a').attributes('x')))
    expect(y('D1', 'a') + h('D1', 'a')).toBeCloseTo(y('D1', 'b') + h('D1', 'b'), 0)
  })

  it('點圖例隱藏系列（至少留一個）；滑過圖例淡化其他系列', async () => {
    mountIt()
    await w!.find('[data-series="b"]').trigger('click')
    expect(w!.emitted('update:hiddenSeries')!.at(-1)).toEqual([['b']])
    await w!.setProps({ hiddenSeries: ['b'] })
    expect(seg('D1', 'b').exists()).toBe(false)
    expect(w!.find('[data-series="b"]').attributes('aria-pressed')).toBe('false')
    expect(live()).toContain('短路')
    await w!.setProps({ hiddenSeries: ['a', 'b'] })
    await w!.find('[data-series="c"]').trigger('click')
    expect(w!.emitted('update:hiddenSeries')!.length).toBe(1)
    await w!.setProps({ hiddenSeries: [] })
    await w!.find('[data-series="a"]').trigger('mouseenter')
    expect((seg('D1', 'b').element as SVGElement).style.opacity).toBe('0.25')
    expect((seg('D1', 'a').element as SVGElement).style.opacity).toBe('1')
  })

  it('滑過一段：tooltip 列出該類別所有系列與合計；點擊切換選取', async () => {
    mountIt({ unit: '件' })
    await seg('D3', 'c').trigger('mouseenter')
    expect(tip().text()).toContain('D3')
    expect(tip().text()).toContain('12 件')
    expect(tip().text()).toContain('60.0%')
    expect(tip().text()).toContain('20 件')
    const ev = w!.emitted('segment-hover')!.at(-1)![0] as StackedBarSegmentEvent
    expect(ev).toMatchObject({ category: 'D3', series: 'c', label: '偏移', value: 12, total: 20 })
    await seg('D3', 'c').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([{ category: 'D3', series: 'c' }])
    await w!.setProps({ selected: { category: 'D3', series: 'c' } })
    expect(seg('D3', 'c').attributes('data-selected')).toBe('')
    expect(w!.find('[data-selected-text]').text()).toContain('D3 · 偏移')
    await w!.find('[data-clear-selection]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([null])
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
  })

  it('鍵盤：← → 換類別、↑ ↓ 換系列、Enter 選取、Esc 關閉', async () => {
    mountIt()
    await key('ArrowRight')
    expect(live()).toContain('D1 · 空焊')
    await key('ArrowUp')
    await key('ArrowRight')
    expect(live()).toContain('D2 · 短路')
    await key('End')
    expect(live()).toContain('D3 · 短路')
    await key('Enter')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([{ category: 'D3', series: 'b' }])
    expect((w!.emitted('segment-click')![0][0] as StackedBarSegmentEvent).value).toBe(2)
    await key('Escape')
    expect(tip().exists()).toBe(false)
  })

  it('沒有 series 時推測欄位；依合計排序；沒有資料時顯示空狀態；layout()', () => {
    mountIt({ series: [], sort: 'total-desc', data: [{ day: 'x', p: 1, q: 1 }, { day: 'y', p: 5, q: 2 }] })
    expect(w!.findAll('[data-category]').map((g) => g.attributes('data-category'))).toEqual(['y', 'x'])
    expect(w!.findAll('[data-series]').map((b) => b.attributes('data-series'))).toEqual(['p', 'q'])
    const vm = w!.vm as unknown as { layout: () => { key: string }[]; domain: () => [number, number] }
    expect(vm.layout()[0].key).toBe('y')
    expect(vm.domain()).toEqual([0, 7])
    w!.unmount()
    mountIt({ data: [] })
    expect(w!.text()).toContain('沒有資料')
  })
})
