import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import TornadoChart from '@/components/library/charts/TornadoChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const data = [
  { name: '人工成本', low: 1080, high: 960, li: '−10%', hi: '+10%' },
  { name: '單價', low: 800, high: 1300, li: 95, hi: 105 },
  { name: '良率', low: 900, high: 1150, li: '92%', hi: '98%' },
  { name: '匯率', low: 990, high: 1020 },
]

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
function mountIt(props: Record<string, unknown> = {}) {
  const ev: Record<string, unknown[]> = {}
  const push = (n: string) => (v: unknown) => (ev[n] ??= []).push(v)
  const w = mount(TornadoChart, {
    attachTo: document.body,
    props: {
      data,
      baseline: 1000,
      lowInputField: 'li',
      highInputField: 'hi',
      width: 600,
      ...props,
      onRowHover: push('hover'),
      onRowClick: push('click'),
      'onUpdate:selected': push('selected'),
    },
  })
  mounted.push(w)
  return { w, ev }
}

describe('TornadoChart', () => {
  it('依擺幅排序；基準、前三項占比、兩段長條從基準出發', () => {
    const { w } = mountIt({ title: '月利潤', unit: '萬' })
    expect(w.findAll('[data-row]').map((r) => r.attributes('data-row'))).toEqual(['1', '2', '0', '3'])
    expect(w.find('[data-baseline-text]').text()).toBe('基準 1,000 萬')
    expect(w.find('[data-top-share]').text()).toBe('前 3 項占總擺幅 96.7%')
    const base = Number(w.find('[data-baseline]').attributes('x1'))
    const row = w.find('[data-row="1"]')
    const low = row.find('[data-bar="low"]')
    const high = row.find('[data-bar="high"]')
    expect(Number(low.attributes('x')) + Number(low.attributes('width'))).toBeCloseTo(base)
    expect(Number(high.attributes('x'))).toBeCloseTo(base)
    expect(row.find('[data-end="min"]').text()).toBe('800')
    expect(row.find('[data-end="max"]').text()).toBe('1,300')
    expect(w.find('[data-plot]').attributes('aria-label')).toContain('月利潤：4 個變數，基準 1,000 萬，影響最大：單價（占 55.6%）')
    expect(w.findAll('.sr-only tbody tr')).toHaveLength(4)
  })

  it('目標值：線、標題列與越過目標的列', () => {
    const { w } = mountIt({ target: 950 })
    expect(w.find('[data-target]').exists()).toBe(true)
    expect(w.find('[data-cross-text]').text()).toBe('2 項單獨變動就可能越過目標 950')
    expect(w.findAll('[data-crosses]').map((r) => r.attributes('data-row'))).toEqual(['1', '2'])
  })

  it('滑過顯示輸入與結果差；點擊選取並讓其他列變淡', async () => {
    const { w, ev } = mountIt()
    await w.find('[data-row="1"]').trigger('mouseenter')
    expect((ev.hover[0] as { label: string }).label).toBe('單價')
    const tip = w.find('[data-tooltip]').text()
    expect(tip).toContain('輸入偏低（95） → 800（−200）')
    expect(tip).toContain('輸入偏高（105） → 1,300（+300）')
    expect(tip).toContain('擺幅 500，占 55.6%')
    await w.find('[data-row="1"]').trigger('click')
    expect(ev.selected).toEqual([1])
    expect(w.find('[data-selected-text]').text()).toContain('已選 單價')
    expect(w.find('[data-row="2"] [data-bar="low"]').attributes('fill-opacity')).toBe('0.3')
    await w.find('[data-clear-selection]').trigger('click')
    expect(ev.selected).toEqual([1, null])
    w.find('svg').element.dispatchEvent(new MouseEvent('mouseleave'))
    await nextTick()
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    expect(ev.hover[ev.hover.length - 1]).toBeNull()
  })

  it('limit 收合其餘項目；選取的項目一併顯示', async () => {
    const { w } = mountIt({ limit: 2 })
    expect(w.findAll('[data-row]')).toHaveLength(2)
    expect(w.find('[data-more]').text()).toBe('顯示其餘 2 項（占 16.7%）')
    await w.find('[data-more]').trigger('click')
    expect(w.findAll('[data-row]')).toHaveLength(4)
    expect(w.find('[data-more]').text()).toBe('收合')
    await w.find('[data-more]').trigger('click')
    await w.setProps({ selected: 3 })
    expect(w.findAll('[data-row]').map((r) => r.attributes('data-row'))).toEqual(['1', '2', '3'])
  })

  it('鍵盤：上下逐項、Enter 選取、Esc 分層', async () => {
    const { w, ev } = mountIt({ limit: 3 })
    const svg = w.find('[data-plot]')
    await svg.trigger('keydown', { key: 'ArrowDown' })
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect((ev.hover[ev.hover.length - 1] as { label: string }).label).toBe('良率')
    expect(w.find('p[aria-live]').text()).toContain('良率：輸入偏低（92%） → 900（−100）')
    await svg.trigger('keydown', { key: 'End' })
    await svg.trigger('keydown', { key: 'Enter' })
    expect(ev.selected).toEqual([0])
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.selected).toEqual([0, null])
    await w.find('[data-more]').trigger('click')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.findAll('[data-row]')).toHaveLength(3)
  })

  it('expose、空資料、自訂名稱與英文', () => {
    const { w } = mountIt({ lowLabel: '悲觀', highLabel: '樂觀', sort: 'none' })
    const vm = w.vm as unknown as { rows: () => { label: string }[]; visibleRows: () => unknown[] }
    expect(vm.rows().map((r) => r.label)).toEqual(['人工成本', '單價', '良率', '匯率'])
    expect(w.find('[data-legend="low"]').text()).toBe('悲觀')
    const { w: e } = mountIt({ data: [] })
    expect(e.text()).toContain('沒有資料')
    const en = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(TornadoChart, { data, baseline: 1000, target: 950 })) })
    mounted.push(en)
    expect(en.find('[data-cross-text]').text()).toBe('2 variables alone could cross the target 950')
    expect(en.find('[data-legend="high"]').text()).toBe('Input high')
  })
})
