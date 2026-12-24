import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import CapabilitySummaryChart from '@/components/library/charts/CapabilitySummaryChart.vue'
import CapabilityHistogram from '@/components/library/charts/CapabilityHistogram.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { CapabilityChar } from '@/components/library/charts/utils/capabilitySummary'

const vals = (mean: number, spread: number, n = 40) => Array.from({ length: n }, (_, i) => mean + spread * Math.sin(i * 1.7))
const CHARS: CapabilityChar[] = [
  { id: 'a', label: 'Bravo 長度', group: 'G2', lsl: 9, usl: 11, values: vals(10, 0.1) },
  { id: 'b', label: 'Alpha 孔距', group: 'G1', lsl: 9.7, usl: 10.5, values: vals(10.3, 0.1) },
  { id: 'c', label: 'Charlie', group: 'G1', lsl: 9.6, usl: 10.4, values: vals(10, 0.1) },
  { id: 'd', label: 'Delta', lsl: 9, usl: 11, values: [10] },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const comp = () => h(CapabilitySummaryChart, { characteristics: CHARS, width: 700, ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return () => wrapper!.findComponent(CapabilitySummaryChart)
}
const order = () => wrapper!.findAll('[data-char]').map((g) => g.attributes('data-char'))

describe('CapabilitySummaryChart', () => {
  it('依能力排序、分級、數量與報讀', () => {
    mountIt({ title: '能力' })
    expect(order()).toEqual(['b', 'c', 'a', 'd']) // 最差在前，無法計算的排最後
    expect(wrapper!.find('[data-char="b"]').attributes('data-level')).toBe('incapable')
    expect(wrapper!.find('[data-char="a"]').attributes('data-level')).toBe('capable')
    expect(wrapper!.find('[data-char="d"]').attributes('data-level')).toBe('na')
    expect(wrapper!.find('[data-char="d"]').text()).toContain('無法計算')
    expect(wrapper!.find('[data-count="na"]').text()).toBe('無法計算 1 項')
    expect(wrapper!.find('[data-char="a"]').attributes('aria-label')).toMatch(/^Bravo 長度：\d\.\d\d（Cpk，\d\.\d\d ~ \d\.\d\d），充足$/)
    expect(wrapper!.find('[data-char="a"] [data-other]').exists()).toBe(true)
    expect(wrapper!.findAll('[data-char][tabindex="0"]')).toHaveLength(1)
  })

  it('資料換了：等級標籤跟著換', async () => {
    const levels = () => wrapper!.findAll('[data-count]').map((b) => b.text())
    wrapper = mount(CapabilitySummaryChart, { props: { characteristics: CHARS.slice(0, 1), width: 700 }, attachTo: document.body })
    expect(levels()).toEqual(['充足 1 項'])
    await wrapper.setProps({ characteristics: CHARS.slice(0, 1).map((c) => ({ ...c, values: vals(11, 0.1) })) })
    // 🔧 原本「不足 1 項」藏著出不來，「充足 0 項」還留在畫面上
    expect(levels()).toEqual(['不足 1 項'])
    expect(wrapper.findAll('[data-counts] li').every((li) => li.isVisible())).toBe(true)
  })

  it('切換指標、排序；不畫另一個指標', async () => {
    const inner = mountIt({ showOther: false })
    expect(wrapper!.find('[data-other]').exists()).toBe(false)
    await wrapper!.find('[data-index="ppk"]').trigger('click')
    expect(inner().emitted('update:index')![0]).toEqual(['ppk'])
    expect(wrapper!.find('[data-char="a"]').attributes('aria-label')).toContain('Ppk')
    await wrapper!.find('[data-sort="name"]').trigger('click')
    expect(order()).toEqual(['b', 'a', 'c', 'd'])
    await wrapper!.find('[data-sort="group"]').trigger('click')
    expect(order()).toEqual(['d', 'b', 'c', 'a']) // 沒有分組在前，組內依能力
    expect(wrapper!.find('[data-char="b"]').text()).toContain('G1 · Alpha 孔距')
    expect(inner().emitted('update:sort')).toHaveLength(2)
  })

  it('點選看分布；鍵盤移動與選取', async () => {
    const inner = mountIt()
    await wrapper!.find('[data-char="c"]').trigger('click')
    expect(inner().emitted('update:selected')![0]).toEqual(['c'])
    expect(wrapper!.find('[data-detail]').exists()).toBe(true)
    expect(wrapper!.findComponent(CapabilityHistogram).props('lsl')).toBe(9.6)
    expect(wrapper!.find('[data-detail]').text()).toContain('規格 9.6 ~ 10.4')
    expect(wrapper!.find('[data-ppm]').text()).toMatch(/^預估 .+ PPM$/)
    expect(wrapper!.find('[data-selected-bar]').exists()).toBe(true)
    await wrapper!.find('[data-close]').trigger('click')
    expect(wrapper!.find('[data-detail]').exists()).toBe(false)
    // 鍵盤
    const svg = wrapper!.find('svg')
    await svg.trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-char')).toBe('c')
    await svg.trigger('keydown', { key: 'End' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-char')).toBe('d')
    await svg.trigger('keydown', { key: 'ArrowDown' })
    await svg.trigger('keydown', { key: 'Home' })
    await svg.trigger('keydown', { key: 'ArrowUp' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-char')).toBe('b')
    await svg.trigger('keydown', { key: 'Enter' })
    expect(inner().emitted('update:selected')!.at(-1)).toEqual(['b'])
    await svg.trigger('keydown', { key: ' ' })
    expect(inner().emitted('update:selected')!.at(-1)).toEqual([null]) // 再按一次取消
    await svg.trigger('keydown', { key: 'x' })
    await wrapper!.find('[data-char="a"]').trigger('focus')
    expect(wrapper!.find('[data-char="a"]').attributes('tabindex')).toBe('0')
  })

  it('受控 props、單邊規格的規格文字、門檻標籤避讓、沒有資料、英文', async () => {
    mountIt({ index: 'ppk', sort: 'name', selected: 'x1', characteristics: [{ id: 'x1', label: 'X', usl: 1, values: vals(0.5, 0.05) }], thresholds: [1, 1.02, 1.67] })
    expect(wrapper!.find('[data-index="ppk"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper!.find('[data-detail]').text()).toContain('規格 — ~ 1')
    // 1 與 1.02 太近：只畫一個標籤
    const labels = wrapper!.findAll('svg text').map((t) => t.text())
    expect(labels).toContain('1')
    expect(labels).not.toContain('1.02')
    expect(labels).toContain('1.67')
    wrapper!.unmount()
    mountIt({ characteristics: [] })
    expect(wrapper!.text()).toContain('沒有量測特性')
    wrapper!.unmount()
    mountIt({ characteristics: [], emptyText: '尚無資料' })
    expect(wrapper!.text()).toContain('尚無資料')
    wrapper!.unmount()
    const inner = mountIt({ autoResize: true }, enUS)
    expect(wrapper!.find('[data-count="na"]').text()).toBe('N/A 1')
    expect(wrapper!.find('[data-sort="worst"]').text()).toBe('Worst first')
    const api = inner().vm as unknown as { rows: () => unknown[]; counts: () => Record<string, number> }
    expect(api.rows()).toHaveLength(4)
    expect(api.counts().na).toBe(1)
  })
})
