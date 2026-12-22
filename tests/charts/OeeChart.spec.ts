import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import OeeChart from '@/components/library/charts/OeeChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { OeeInput } from '@/components/library/charts/utils/oee'

const ITEMS: OeeInput[] = [
  { id: 'a', name: 'SMT-1', plannedTime: 480, losses: { breakdown: 30, setup: 18, minorStops: 20, reducedSpeed: 12.8, startupRejects: 2, productionRejects: 6 } },
  { id: 'b', name: 'SMT-2', plannedTime: 480, losses: { breakdown: 5, setup: 10, minorStops: 4, reducedSpeed: 4, startupRejects: 0.2, productionRejects: 0.2 } },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
const mountIt = (props: Record<string, unknown> = {}) => (wrapper = mount(OeeChart, { props: { items: ITEMS, width: 700, ...props }, attachTo: document.body }))

describe('OeeChart', () => {
  it('KPI、目標比較、最大損失、瀑布每一段與報讀表格', () => {
    const w = mountIt({ title: 'OEE' })
    expect(w.find('[data-current]').text()).toBe('SMT-1')
    const kpi = (k: string) => w.find(`[data-kpi="${k}"]`)
    expect(kpi('oee').text()).toContain('81.5%')
    expect(kpi('oee').text()).toContain('目標 85%')
    expect(kpi('oee').text()).toContain('（未達）')
    expect(kpi('availability').text()).toContain('90%')
    expect(kpi('availability').text()).not.toContain('（未達）') // 剛好 90%
    expect(w.find('[data-biggest]').text()).toBe('最大損失：設備故障 30 分（計畫時間的 6.3%）')
    expect(w.findAll('[data-step]')).toHaveLength(10)
    expect(w.find('[data-step="breakdown"]').text()).toContain('−30')
    expect(w.find('[data-step="valuable"]').text()).toContain('391')
    expect(w.find('svg').attributes('aria-label')).toBe('SMT-1 的 OEE 損失瀑布，OEE 81.5%')
    expect(w.findAll('.sr-only table tbody tr')).toHaveLength(10)
  })

  it('指標的欄數看圖表的寬度，不看視窗寬度', async () => {
    const w = mountIt()
    expect(w.find('[data-kpis]').classes()).toContain('grid-cols-4')
    await w.setProps({ width: 400 })
    expect(w.find('[data-kpis]').classes()).toContain('grid-cols-2')
    expect(w.find('[data-kpis]').attributes('class')).not.toMatch(/(sm|md|lg):/)
  })

  it('滑過一段顯示提示；多台設備比較與選取（非受控 / v-model）', async () => {
    const w = mountIt()
    await w.find('[data-step="setup"]').trigger('mouseenter')
    expect(w.find('[data-tip]').text()).toContain('換線調整')
    expect(w.find('[data-tip]').text()).toContain('稼動損失')
    await w.find('svg').trigger('mouseleave')
    expect(w.find('[data-tip]').exists()).toBe(false)

    const rowB = w.find('[data-item="b"]')
    expect(rowB.attributes('aria-label')).toMatch(/^SMT-2 95.1%（OEE），稼動率 96.9%/) // (480 − 23.4) ÷ 480
    await rowB.trigger('click')
    expect(w.find('[data-current]').text()).toBe('SMT-2')
    expect(rowB.attributes('aria-pressed')).toBe('true')
    expect(w.emitted('update:selected')![0]).toEqual(['b'])
    expect((w.emitted('select')![0][0] as OeeInput).id).toBe('b')
    wrapper!.unmount()

    const sel = ref<string | null>('b')
    wrapper = mount({ render: () => h(OeeChart, { items: ITEMS, selected: sel.value, 'onUpdate:selected': (v: string) => (sel.value = v) }) })
    expect(wrapper.find('[data-current]').text()).toBe('SMT-2')
    await wrapper.find('[data-item="a"]').trigger('click')
    expect(sel.value).toBe('a')
  })

  it('不比較目標、自訂單位與格式、只有一台不顯示比較、沒有資料、對外方法', () => {
    const w = mountIt({ items: [ITEMS[1]], benchmark: false, unit: 'h', valueFormat: (v: number) => v.toFixed(2) })
    expect(w.find('[data-kpi="oee"]').text()).not.toContain('目標')
    expect(w.find('[data-step="breakdown"]').text()).toContain('−5.00')
    expect(w.find('[aria-labelledby]').exists()).toBe(false)
    expect(w.text()).toContain('h')
    expect((w.vm as unknown as { result: () => { oee: number } }).result().oee).toBeGreaterThan(0.9)
    wrapper!.unmount()
    const e = mountIt({ items: [] })
    expect(e.text()).toContain('沒有資料')
    expect((e.vm as unknown as { result: () => unknown }).result()).toBeNull()
    wrapper!.unmount()
    // 沒有任何損失：沒有「最大損失」
    const perfect = mountIt({ items: [{ id: 'p', name: 'P', plannedTime: 100, losses: {} }], benchmark: { oee: 0.5 } })
    expect(perfect.find('[data-biggest]').exists()).toBe(false)
    expect(perfect.find('[data-kpi="availability"]').text()).not.toContain('目標')
  })

  it('英文語系', () => {
    wrapper = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(OeeChart, { items: ITEMS })) })
    expect(wrapper.text()).toContain('Availability')
    expect(wrapper.text()).toContain('Biggest loss: Breakdowns 30 min')
  })
})

describe('OeeChart 改善模擬', () => {
  it('點損失長條打開面板，選減少比例後顯示模擬 OEE 並 emit update:improvements', async () => {
    const w = mountIt()
    expect(w.find('[data-sim-hint]').exists()).toBe(true)
    const bar = w.find('[data-step="breakdown"]')
    expect(bar.attributes('role')).toBe('button')
    expect(w.find('[data-step="planned"]').attributes('role')).toBeUndefined()
    await bar.trigger('click')
    expect(w.find('[data-sim-title]').text()).toBe('模擬改善：設備故障（目前 30 分）')
    expect(bar.attributes('aria-pressed')).toBe('true')
    await w.find('[data-sim-cut="0.5"]').trigger('click')
    expect(w.emitted('update:improvements')?.[0]).toEqual([{ breakdown: 0.5 }])
    expect(w.find('[data-sim-result]').text()).toContain('模擬 OEE 81.5% → 84.6%（+3.1 個百分點）')
    expect(w.find('[data-sim-result]').text()).toContain('多出有效時間 15 分')
    expect(w.find('[data-sim-recovered]').exists()).toBe(true)
    expect(w.find('[data-sim-ghost]').exists()).toBe(true)
    expect(w.find('[data-sim-cut="0.5"]').attributes('aria-pressed')).toBe('true')
    expect(w.find('[data-sim-announce]').text()).toBe('設備故障 減少 50%，模擬 OEE 84.6%')
    await w.find('[data-sim-reset]').trigger('click')
    expect(w.emitted('update:improvements')?.[1]).toEqual([{}])
    expect(w.find('[data-sim-result]').exists()).toBe(false)
  })

  it('鍵盤 Enter 打開；Esc 先關面板再清除模擬；清除按鈕', async () => {
    const w = mountIt({ improvements: { setup: 1, minorStops: 0.25 } })
    expect(w.find('[data-sim-result]').text()).toContain('→')
    await w.find('[data-step="setup"]').trigger('keydown', { key: 'Enter' })
    expect(w.find('[data-sim-panel]').exists()).toBe(true)
    await w.find('.oee-chart').trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-sim-panel]').exists()).toBe(false)
    expect(w.emitted('update:improvements')).toBeUndefined()
    await w.find('.oee-chart').trigger('keydown', { key: 'Escape' })
    expect(w.emitted('update:improvements')?.[0]).toEqual([{}])
    await w.setProps({ improvements: { setup: 0.1 } })
    await w.find('[data-sim-clear]').trigger('click')
    expect(w.emitted('update:improvements')?.[1]).toEqual([{}])
  })

  it('切換設備時沿用模擬比例；expose simulate／simulation／clearImprovements', async () => {
    const w = mountIt()
    const vm = w.vm as unknown as { simulate: (k: string, r: number) => void; clearImprovements: () => void; simulation: () => { deltaOee: number; simulated: { oee: number } } | null }
    vm.simulate('breakdown', 1)
    await nextTick()
    expect(vm.simulation()!.simulated.oee).toBeCloseTo(421.2 / 480, 10)
    await w.find('[data-item="b"]').trigger('click')
    expect(vm.simulation()!.deltaOee).toBeCloseTo(5 / 480, 10)
    vm.clearImprovements()
    await nextTick()
    expect(w.find('[data-sim-result]').exists()).toBe(false)
  })

  it('simulatable=false 時損失長條不可點也沒有提示', async () => {
    const w = mountIt({ simulatable: false })
    const bar = w.find('[data-step="breakdown"]')
    expect(bar.attributes('tabindex')).toBeUndefined()
    await bar.trigger('click')
    expect(w.find('[data-sim-panel]').exists()).toBe(false)
    expect(w.find('[data-sim-hint]').exists()).toBe(false)
  })
})
