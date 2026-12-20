import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import MetricTreeChart from '@/components/library/charts/MetricTreeChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { MetricNode } from '@/components/library/charts/utils/metricTree'

const TREE: MetricNode = {
  id: 'rev',
  label: '營收',
  op: '×',
  children: [
    {
      id: 'qty',
      label: '出貨量',
      op: '+',
      unit: '台',
      children: [
        { id: 'a', label: 'A', value: 5200, target: 5000, unit: '台' },
        { id: 'b', label: 'B', value: 3900, target: 4500, unit: '台' },
      ],
    },
    { id: 'price', label: '單價', value: 1000, target: 1000, unit: '元' },
  ],
}

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(MetricTreeChart, { props: { data: TREE, title: '營收', ...props }, attachTo: document.body }))
const node = (id: string) => w!.find(`[data-node="${id}"]`)
const key = async (k: string) => {
  ;(document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
  await flushPromises()
}
const active = () => (document.activeElement as HTMLElement).getAttribute('data-node')

describe('MetricTreeChart', () => {
  it('節點內容、狀態、計算值、最不利節點、運算子', () => {
    mountIt()
    expect(w!.find('[role="tree"]').attributes('aria-labelledby')).toBe(w!.find('h3').attributes('id'))
    // 最不利的 B 自動展開出來
    expect(node('b').exists()).toBe(true)
    expect(node('b').classes()).toContain('ring-danger')
    expect(w!.find('[data-worst-summary]').text()).toBe('差異最不利：B（−13.3%）')
    expect(node('qty').find('[data-value]').text()).toBe('9,100 台')
    expect(node('qty').text()).toContain('（計算）')
    expect(node('qty').attributes('data-status')).toBe('bad')
    expect(node('price').attributes('data-status')).toBe('neutral')
    expect(node('a').find('[data-variance]').text()).toBe('+4.0%')
    expect(node('rev').attributes('aria-label')).toBe('營收 9,100,000，目標 9,500,000，−4.2%（差異），落後目標，由下層相乘')
    expect(node('rev').attributes('aria-level')).toBe('1')
    expect(node('a').attributes('aria-level')).toBe('3')
    expect(node('rev').attributes('aria-expanded')).toBe('true')
    expect(node('a').attributes('aria-expanded')).toBeUndefined()
    expect(w!.findAll('[data-op-mark]').map((m) => m.text())).toEqual(['×', '+'])
    expect(node('rev').attributes('tabindex')).toBe('0')
    expect(node('a').attributes('tabindex')).toBe('-1')
  })

  it('點選：選取並切換展開；全部展開 / 收合', async () => {
    mountIt()
    await node('qty').trigger('click')
    expect(w!.emitted('select')![0][0]).toMatchObject({ id: 'qty' })
    expect(w!.emitted('toggle')![0]).toEqual(['qty', false])
    expect(node('a').exists()).toBe(false)
    expect(node('qty').attributes('aria-selected')).toBe('true')
    expect(w!.text()).toContain('已收合 出貨量')
    await node('qty').trigger('click')
    expect(node('a').exists()).toBe(true)
    expect(w!.text()).toContain('已展開 出貨量')
    // 葉節點只選取
    await node('a').trigger('click')
    expect(w!.emitted('toggle')).toHaveLength(2)
    await w!.find('[data-collapse-all]').trigger('click')
    expect(w!.findAll('[data-node]')).toHaveLength(1)
    await w!.find('[data-expand-all]').trigger('click')
    expect(w!.findAll('[data-node]')).toHaveLength(5)
  })

  it('鍵盤：上下、Home / End、→ 展開或進子項、← 收合或回上層', async () => {
    mountIt()
    ;(node('rev').element as HTMLElement).focus()
    await key('ArrowDown')
    expect(active()).toBe('qty')
    await key('ArrowDown')
    expect(active()).toBe('a')
    await key('ArrowRight') // 葉節點：不動
    expect(active()).toBe('a')
    await key('ArrowLeft') // 回上層
    expect(active()).toBe('qty')
    await key('ArrowLeft') // 收合
    expect(node('a').exists()).toBe(false)
    await key('ArrowRight') // 展開
    expect(node('a').exists()).toBe(true)
    await key('ArrowRight') // 進第一個子項
    expect(active()).toBe('a')
    await key('End')
    expect(active()).toBe('price')
    await key('ArrowDown') // 最後一個：不動
    expect(active()).toBe('price')
    await key('Home')
    expect(active()).toBe('rev')
    await key('ArrowUp')
    expect(active()).toBe('rev')
    await key('ArrowLeft') // 根收合
    expect(w!.findAll('[data-node]')).toHaveLength(1)
    await key('ArrowLeft') // 根沒有上層
    expect(active()).toBe('rev')
    await key('Tab') // 其他鍵不處理
  })

  it('不框最不利、展開深度、自訂格式、資料更換、空資料、expose、英文', async () => {
    mountIt({ highlightWorst: false, expandDepth: 0, valueFormat: (v: number) => `#${v}` })
    expect(w!.find('[data-worst-summary]').exists()).toBe(false)
    expect(w!.findAll('[data-node]')).toHaveLength(1)
    expect(node('rev').find('[data-value]').text()).toBe('#9100000')
    const api = w!.vm as unknown as { resolved: () => { value: number }; expandAll: () => void; collapseAll: () => void }
    expect(api.resolved().value).toBe(9100000)
    api.expandAll()
    await nextTick()
    expect(w!.findAll('[data-node]')).toHaveLength(5)
    // 只有根、沒有目標
    await w!.setProps({ data: { id: 'solo', label: '單一', value: 3 } })
    expect(w!.find('[data-expand-all]').exists()).toBe(false)
    expect(node('solo').text()).toContain('無目標')
    await w!.setProps({ data: null })
    expect(w!.text()).toContain('沒有指標資料')
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(MetricTreeChart, { data: TREE }) }) })
    expect(w.find('[role="tree"]').attributes('aria-label')).toBe('Metric tree')
    expect(w.find('[data-worst-summary]').text()).toBe('Biggest shortfall: B (−13.3%)')
  })
})

describe('MetricTreeChart 明細與模擬', () => {
  it('選取顯示明細，模擬值往上重算，Esc 關閉明細', async () => {
    mountIt({ expandDepth: 2 })
    await node('b').trigger('click')
    expect(w!.emitted('update:selected')!.slice(-1)[0]).toEqual(['b'])
    expect(w!.find('[data-detail-title]').text()).toBe('B')
    expect(w!.find('[data-detail-text]').text()).toContain('3,900 台')
    const input = w!.find('[data-sim-input]')
    expect((input.element as HTMLInputElement).value).toBe('3900')
    ;(input.element as HTMLInputElement).value = '4500'
    await input.trigger('change')
    expect(w!.emitted('update:overrides')!.slice(-1)[0]).toEqual([{ b: 4500 }])
    expect(node('b').find('[data-simulated]').exists()).toBe(true)
    expect(node('a').find('[data-simulated]').exists()).toBe(false)
    expect(node('qty').find('[data-value]').text()).toBe('9,700 台')
    expect(node('rev').find('[data-simulated]').exists()).toBe(true)
    expect(w!.find('[data-sim-banner]').text()).toContain('模擬：調整 1 個指標，營收 9,100,000 → 9,700,000（+6.6%）')
    await w!.find('[data-sim-step="0.05"]').trigger('click')
    expect(w!.emitted('update:overrides')!.slice(-1)[0]).toEqual([{ b: 4725 }])
    await w!.find('[data-sim-reset]').trigger('click')
    expect(w!.emitted('update:overrides')!.slice(-1)[0]).toEqual([{}])
    expect(w!.find('[data-sim-banner]').exists()).toBe(false)
    node('b').element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(w!.find('[data-metric-detail]').exists()).toBe(false)
    expect(w!.emitted('update:selected')!.slice(-1)[0]).toEqual([null])
  })

  it('v-model 初值、全部還原與 expose', async () => {
    mountIt({ selected: 'price', overrides: { price: 1100 }, expandDepth: 2 })
    expect(w!.find('[data-detail-title]').text()).toBe('單價')
    expect(w!.find('[data-sim-banner]').text()).toContain('+10.0%')
    await w!.find('[data-sim-clear]').trigger('click')
    expect(w!.emitted('update:overrides')!.slice(-1)[0]).toEqual([{}])
    const vm = w!.vm as unknown as { simulate: (id: string, v: number | null) => void; select: (id: string | null) => void }
    vm.simulate('a', 6000)
    await nextTick()
    expect(w!.emitted('update:overrides')!.slice(-1)[0]).toEqual([{ a: 6000 }])
    vm.select(null)
    await nextTick()
    expect(w!.find('[data-metric-detail]').exists()).toBe(false)
    w!.unmount()
    mountIt({ selected: 'b', simulatable: false })
    expect(w!.find('[data-sim-controls]').exists()).toBe(false)
  })
})
