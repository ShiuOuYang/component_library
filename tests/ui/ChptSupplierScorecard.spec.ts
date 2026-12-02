import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptSupplierScorecard from '@/components/library/ui/ChptSupplierScorecard.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { SupplierRecord } from '@/components/library/shared/supplierScore'

const SUP: SupplierRecord[] = [
  { id: 'a', name: '甲', category: '電子', periods: [{ period: '1 月', ppm: 500, onTime: 0.95, cost: 80, service: 90 }, { period: '2 月', ppm: 200, onTime: 0.99, cost: 82, service: 90 }] },
  { id: 'b', name: '乙', periods: [{ period: '1 月', lotReject: 0.03, onTime: 0.85 }, { period: '2 月', lotReject: 0.04, onTime: 0.84 }] },
  { id: 'c', name: '丙', periods: [{ period: '1 月', ppm: 1000, onTime: 0.97, cost: 70 }, { period: '2 月', ppm: 1000, onTime: 0.97, cost: 70 }] },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const comp = () => h(ChptSupplierScorecard, { suppliers: SUP, ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { inner: () => wrapper!.findComponent(ChptSupplierScorecard) }
}
const row = (id: string) => wrapper!.find(`[data-supplier="${id}"]`)
const order = () => wrapper!.findAll('[data-supplier]').map((r) => r.attributes('data-supplier'))

describe('ChptSupplierScorecard', () => {
  it('排名、分級、變化、需要改善、趨勢', () => {
    mountIt({ title: '評鑑' })
    expect(wrapper!.find('h3').text()).toBe('評鑑')
    expect(wrapper!.text()).toContain('評鑑期間：2 月')
    expect(order()).toEqual(['a', 'c', 'b'])
    expect(row('a').attributes('data-grade')).toBe('A')
    expect(row('b').attributes('data-grade')).toBe('D')
    expect(row('b').find('[data-improve]').exists()).toBe(true)
    expect(row('a').find('[data-improve]').exists()).toBe(false)
    expect(row('a').find('[data-delta]').text()).toContain('▲')
    expect(row('b').find('[data-delta]').text()).toContain('▼')
    expect(row('c').find('[data-delta]').text()).toContain('–')
    expect(row('c').find('[data-score="service"]').text()).toBe('—')
    expect(row('b').find('[data-score="delivery"]').classes()).toContain('text-danger')
    expect(row('a').find('[data-spark]').attributes('aria-label')).toContain('1 月')
    expect(wrapper!.find('[data-grade-count="D"]').text()).toBe('D 級 1')
  })

  it('調整權重即時重算', async () => {
    const weights = ref<Record<string, number> | null>(null)
    mountIt({ 'onUpdate:weights': (v: Record<string, number>) => (weights.value = v) })
    const inputs = wrapper!.findAllComponents(ChptInputNumber)
    inputs[2].vm.$emit('update:modelValue', 0) // 成本 0
    await nextTick()
    expect(weights.value).toEqual({ quality: 40, delivery: 30, cost: 0, service: 10 })
    expect(wrapper!.find('[data-weight-sum]').text()).toBe('合計 80%（依比例換算）')
    inputs[0].vm.$emit('update:modelValue', null)
    await nextTick()
    expect(weights.value!.quality).toBe(0)
  })

  it('受控的權重、展開明細、唯讀', async () => {
    mountIt({ weights: { quality: 100, delivery: 0, cost: 0, service: 0 }, readonly: true })
    expect(wrapper!.find('[data-weights]').exists()).toBe(false)
    expect(order()).toEqual(['a', 'c', 'b'])
    await row('a').find('[data-open]').trigger('click')
    expect(row('a').find('[data-open]').attributes('aria-expanded')).toBe('true')
    const detail = wrapper!.find('[data-detail]')
    expect(detail.text()).toContain('甲 各期明細')
    expect(detail.text()).toContain('500 PPM')
    expect(detail.text()).toContain('99%')
    await row('b').find('[data-open]').trigger('click')
    expect(wrapper!.find('[data-detail]').text()).toContain('批退 3%')
    await row('b').find('[data-open]').trigger('click')
    expect(wrapper!.find('[data-detail]').exists()).toBe(false)
  })

  it('空狀態、沒有分數、自訂門檻、expose、英文', () => {
    mountIt({ suppliers: [] })
    expect(wrapper!.text()).toContain('沒有供應商資料')
    wrapper!.unmount()
    const { inner } = mountIt({ suppliers: [...SUP, { id: 'z', name: '戊', periods: [{ period: '2 月' }] }], config: { thresholds: { A: 99 } } })
    expect(row('z').attributes('data-grade')).toBe('none')
    expect(row('z').find('[data-total]').text()).toBe('—')
    expect(row('a').attributes('data-grade')).toBe('B')
    expect((inner().vm as unknown as { scores: () => unknown[] }).scores()).toHaveLength(4)
    wrapper!.unmount()
    mountIt({}, enUS)
    expect(wrapper!.find('[data-grade-count="A"]').text()).toBe('Grade A: 1')
    expect(row('b').find('[data-improve]').text()).toBe('Needs improvement')
  })
})
