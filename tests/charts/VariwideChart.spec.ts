import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import VariwideChart from '@/components/library/charts/VariwideChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { VariwideBar } from '@/components/library'

const DATA = [
  { p: 'A', r: 1, q: 600 },
  { p: 'B', r: 4, q: 100 },
  { p: 'C', r: 2, q: 300 },
]
const BASE = { data: DATA, categoryField: 'p', valueField: 'r', weightField: 'q', width: 600, height: 300 }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(VariwideChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const bar = (k: string) => w!.find(`[data-bar="${k}"]`)
const rect = (k: string) => bar(k).find('[data-bar-rect]')
const key = (k: string) => plot().trigger('keydown', { key: k })
const num = (k: string, a: string) => Number(rect(k).attributes(a))

describe('VariwideChart', () => {
  it('寬度依量、高度依比率、面積最大、寬度說明、摘要與資料表', () => {
    mountIt({ title: '不良', valueLabel: '不良率', weightLabel: '產量', areaLabel: '不良數', unit: '%' })
    expect(w!.findAll('[data-bar]')).toHaveLength(3)
    // A 的寬度是 B 的 6 倍（扣掉間隔後約略）
    expect(num('A', 'width') / num('B', 'width')).toBeGreaterThan(5)
    expect(num('B', 'height')).toBeGreaterThan(num('C', 'height'))
    expect(num('A', 'x')).toBeLessThan(num('B', 'x'))
    expect(w!.find('[data-largest]').text()).toBe('不良數最大：A（佔 37.5%）')
    expect(w!.find('[data-width-note]').text()).toBe('寬度 ＝ 產量')
    expect(w!.findAll('[data-x-label]').map((t) => t.text())).toEqual(['A', 'B', 'C'])
    expect(plot().attributes('aria-label')).toBe('不良：3 項，高度是不良率、寬度是產量，面積最大的是 A（37.5%）。可用左右鍵逐條查看，Enter 選取，Esc 關閉')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[1]).toEqual(['B', '4 %', '100', '400（25.0%）'])
  })

  it('目標線：超標改警示色與統計；加權平均線；排序', async () => {
    mountIt({ reference: 1.5, referenceLabel: '目標', showMean: true, unit: '%' })
    expect(w!.find('[data-reference]').exists()).toBe(true)
    expect(w!.find('[data-reference-label]').text()).toBe('目標 1.5 %')
    expect(w!.find('[data-above-count]').text()).toBe('超過目標 2 項，佔總量 40.0%')
    expect(rect('B').attributes('style')).not.toBe(rect('A').attributes('style'))
    expect(w!.find('[data-mean]').exists()).toBe(true)
    expect(w!.find('[data-mean-label]').text()).toBe('加權平均 1.6 %')
    await w!.setProps({ sort: 'value-desc' })
    expect(w!.findAll('[data-bar]').map((b) => b.attributes('data-bar'))).toEqual(['B', 'C', 'A'])
    await w!.setProps({ sort: 'area-desc' })
    expect(w!.findAll('[data-bar]').map((b) => b.attributes('data-bar'))).toEqual(['A', 'C', 'B'])
  })

  it('滑過：提示框（比率、量與佔比、面積與佔比、與目標差）；點一下切換選取', async () => {
    mountIt({ reference: 1.5, unit: '%', weightUnit: '件' })
    await bar('C').trigger('mouseenter')
    const text = tip().text().replace(/\s+/g, ' ')
    expect(text).toContain('C')
    expect(text).toContain('2 %')
    expect(text).toContain('300 件（30.0%）')
    expect(text).toContain('600（37.5%）')
    expect(text).toContain('與目標差 +0.5 %')
    expect((w!.emitted('bar-hover')!.at(-1)![0] as VariwideBar).key).toBe('C')
    expect(live()).toBe('C：2 %，300 件，佔面積 37.5%')
    await bar('C').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['C'])
    expect((w!.emitted('bar-click')![0][0] as VariwideBar).area).toBe(600)
    await w!.setProps({ selected: 'C' })
    expect(bar('C').attributes('data-selected')).toBe('')
    expect(rect('A').attributes('style')).toContain('opacity: 0.3')
    await w!.find('[data-clear-selection]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([null])
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(w!.emitted('bar-hover')!.at(-1)).toEqual([null])
  })

  it('鍵盤：← → / Home / End、Enter 選取、Esc 關閉', async () => {
    mountIt()
    await key('ArrowRight')
    expect(tip().text()).toContain('A')
    await key('ArrowRight')
    expect(tip().find('div').text()).toBe('B')
    await key('End')
    expect(tip().find('div').text()).toBe('C')
    await key('ArrowRight')
    expect(tip().find('div').text()).toBe('C')
    await key('Home')
    await key('Enter')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['A'])
    await key('Escape')
    expect(tip().exists()).toBe(false)
  })

  it('有名稱比長條寬時全部斜著寫、窄長條不寫數值；太擠的不標；沒有資料；enUS', () => {
    mountIt({ data: [{ p: 'Wide', r: 1, q: 1000 }, { p: 'Tiny', r: 2, q: 1 }] })
    expect(bar('Tiny').find('[data-x-label]').text()).toBe('Tiny')
    for (const p of ['Wide', 'Tiny']) expect(bar(p).find('[data-x-label]').attributes('transform')).toContain('rotate(-45)')
    expect(bar('Tiny').find('[data-value-label]').exists()).toBe(false)
    expect(bar('Wide').find('[data-value-label]').text()).toBe('1')
    w!.unmount()
    // 都放得下時照樣平放
    mountIt({ data: [{ p: 'A', r: 1, q: 1 }, { p: 'B', r: 2, q: 1 }] })
    expect(bar('A').find('[data-x-label]').attributes('transform')).toBeUndefined()
    w!.unmount()
    // 三個緊鄰的窄長條：只標排得下的，寬的優先
    mountIt({ data: [{ p: 'Wide', r: 1, q: 1000 }, { p: 'T1', r: 2, q: 1 }, { p: 'T2', r: 2, q: 3 }, { p: 'T3', r: 2, q: 1 }] })
    expect(['Wide', 'T1', 'T2', 'T3'].filter((p) => bar(p).find('[data-x-label]').exists())).toEqual(['Wide', 'T2'])
    w!.unmount()
    mountIt({ data: [{ p: 'X', r: 1, q: 0 }] })
    expect(w!.text()).toContain('沒有資料')
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(VariwideChart, { ...BASE, reference: 1.5 })) }, { attachTo: document.body })
    expect(w.find('[data-largest]').text()).toBe('Largest area: A (37.5%)')
    expect(w.find('[data-above-count]').text()).toBe('2 above target, 40.0% of volume')
    expect(w.find('[data-width-note]').text()).toBe('Width = Width')
  })
})
