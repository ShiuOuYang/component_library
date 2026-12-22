import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import VariwideChart from '@/components/library/charts/VariwideChart.vue'
import { variwideExcess, variwideImprove, variwideLayout } from '@/components/library'

// 面積 600 + 400 + 600 = 1600，量 1000，加權平均 1.6
const DATA = [
  { p: 'A', r: 1, q: 600 },
  { p: 'B', r: 4, q: 100 },
  { p: 'C', r: 2, q: 300 },
]
const F = { categoryField: 'p', valueField: 'r', weightField: 'q' }
const BASE = { data: DATA, ...F, width: 600, height: 300, reference: 1.5, referenceLabel: '目標', areaLabel: '不良數', valueLabel: '不良率', weightLabel: '產量' }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(VariwideChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const item = (k: string) => w!.find(`[data-excess-item="${k}"]`)
const rectH = (k: string) => Number(w!.find(`[data-bar="${k}"] [data-bar-rect]`).attributes('height'))

describe('VariwideChart 試算與排序', () => {
  it('工具函式：可減少的面積、沒超標的不受影響', () => {
    const l = variwideLayout(DATA, F)
    expect(variwideExcess(l, 1.5).map((e) => [e.bar.key, e.excess])).toEqual([
      ['B', 250],
      ['C', 150],
    ])
    const m = variwideImprove(l, 1.5, ['A', 'B'])
    expect(m).toMatchObject({ reduction: 250, totalArea: 1350 })
    expect(m.reductionShare).toBeCloseTo(250 / 1600)
    expect(m.weightedMean).toBeCloseTo(1.35)
  })

  it('列出超標項目；點選後長條降到目標、虛線框保留原高度', async () => {
    mountIt({ showExcess: true, unit: '%' })
    expect(w!.findAll('[data-excess-item]').map((b) => b.text())).toEqual(['B−250（15.6%）', 'C−150（9.4%）'])
    expect(w!.find('[data-improved-hint]').exists()).toBe(true)
    const before = rectH('B')
    await item('B').trigger('click')
    expect(w!.emitted('update:improved')).toEqual([[['B']]])
    expect(item('B').attributes('aria-pressed')).toBe('true')
    expect(rectH('B') / before).toBeCloseTo(1.5 / 4)
    expect(rectH('B') + Number(w!.find('[data-bar="B"] [data-ghost]').attributes('height'))).toBeCloseTo(before)
    expect(w!.find('[data-improved]').text()).toBe('勾選的都降到目標：不良數 −250（−15.6%），加權平均 1.6 % → 1.35 %')
    await w!.find('[data-clear-improved]').trigger('click')
    expect(w!.emitted('update:improved')![1]).toEqual([[]])
    expect(rectH('B')).toBeCloseTo(before)
  })

  it('父層重繪時傳入內容相同的新陣列，不會蓋掉使用者的勾選', async () => {
    mountIt({ showExcess: true, improved: ['B'] })
    await item('C').trigger('click')
    await w!.setProps({ improved: ['B'], title: 'x' })
    expect(item('C').attributes('aria-pressed')).toBe('true')
    await w!.setProps({ improved: [] })
    expect(w!.find('[data-ghost]').exists()).toBe(false)
  })

  it('沒有超標時說明；沒有目標時不顯示', async () => {
    mountIt({ showExcess: true, reference: 5 })
    expect(w!.find('[data-no-excess]').exists()).toBe(true)
    await w!.setProps({ reference: null })
    expect(w!.find('[data-excess]').exists()).toBe(false)
  })

  it('sortable：切換排序', async () => {
    mountIt({ sortable: true })
    expect(w!.findAll('[data-sort-by]').map((b) => b.text())).toEqual(['原順序', '依不良率', '依產量', '依不良數'])
    await w!.find('[data-sort-by="value-desc"]').trigger('click')
    expect(w!.emitted('update:sort')).toEqual([['value-desc']])
    expect(w!.findAll('[data-bar]').map((b) => b.attributes('data-bar'))).toEqual(['B', 'C', 'A'])
  })
})
