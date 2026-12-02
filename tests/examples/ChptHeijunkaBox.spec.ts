import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptHeijunkaBox from '@/examples/ChptHeijunkaBox.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { HeijunkaProduct } from '@/examples/utils/heijunka'

const PRODUCTS: HeijunkaProduct[] = [
  { id: 'A', name: '標準', demand: 3 },
  { id: 'B', demand: 2, color: 'rgb(1, 2, 3)' },
  { id: 'C', demand: 1 },
  { id: 'Z', demand: 0 },
]
const SLOTS = ['08', '09', '10']

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const plan = ref<string[][] | null>(null)
  const comp = () =>
    h(ChptHeijunkaBox, { products: PRODUCTS, slots: SLOTS, modelValue: plan.value, 'onUpdate:modelValue': (v: string[][]) => (plan.value = v), ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { plan, inner: () => wrapper!.findComponent(ChptHeijunkaBox) }
}
const countsOf = (id: string) => wrapper!.find(`[data-product="${id}"]`).findAll('td').map((td) => td.findAll('button').length)
const dragEvent = (type: string) => {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(e, 'dataTransfer', { value: { setData: () => {} } })
  return e
}

describe('ChptHeijunkaBox', () => {
  it('自動平準化：順序、時段、摘要、容量', () => {
    mountIt({ capacity: 2, title: '二線' })
    expect(wrapper!.find('h3').text()).toBe('二線')
    expect(wrapper!.find('[data-sequence]').text().replace(/\s+/g, '')).toBe('ABACBA')
    expect(wrapper!.findAll('[data-product]').map((r) => r.attributes('data-product'))).toEqual(['A', 'B', 'C'])
    expect(countsOf('A')).toEqual([1, 1, 1]) // [A B] [A C] [B A]
    expect(wrapper!.find('[data-summary]').text()).toContain('6')
    expect(wrapper!.find('[data-deviation]').classes()).toContain('text-success')
    expect(wrapper!.findAll('[data-slot-total]').map((c) => c.text())).toEqual(['2/2', '2/2', '2/2'])
    expect(wrapper!.find('[data-over]').exists()).toBe(false)
    expect(wrapper!.find('[data-card="B:0"]').attributes('style')).toContain('rgb(1, 2, 3)')
    expect(wrapper!.find('[data-card="A:0"]').attributes('aria-label')).toBe('標準，08 時段第 1 張')
  })

  it('鍵盤移動、超過容量、自動平準化', async () => {
    const { plan, inner } = mountIt({ capacity: 2 })
    const card = wrapper!.find('[data-card="C:1"]')
    await card.trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    expect(plan.value).toEqual([['A', 'B'], ['A'], ['B', 'A', 'C']])
    expect(inner().emitted('move')![0][0]).toEqual({ productId: 'C', from: 1, to: 2 })
    expect(document.activeElement?.getAttribute('data-card')).toBe('C:2')
    expect(wrapper!.find('[data-over]').text()).toBe('超過容量的時段：10')
    expect(wrapper!.text()).toContain('C 一張從 09 移到 10')
    // 邊界與其他按鍵不動
    await wrapper!.find('[data-card="C:2"]').trigger('keydown', { key: 'ArrowRight' })
    await wrapper!.find('[data-card="C:2"]').trigger('keydown', { key: 'Enter' })
    expect(inner().emitted('move')).toHaveLength(1)
    await wrapper!.find('[data-auto]').trigger('click')
    expect(plan.value).toEqual([['A', 'B'], ['A', 'C'], ['B', 'A']])
    expect(wrapper!.text()).toContain('已依需求重新平準化')
  })

  it('拖曳：只能在同一個產品內', async () => {
    const { plan } = mountIt()
    const card = wrapper!.find('[data-card="A:0"]')
    card.element.dispatchEvent(dragEvent('dragstart'))
    // 拖到別的產品列：不接受
    const other = wrapper!.find('[data-cell="B:2"]')
    const over = dragEvent('dragover')
    other.element.dispatchEvent(over)
    expect(over.defaultPrevented).toBe(false)
    // 同一列
    const target = wrapper!.find('[data-cell="A:2"]')
    const over2 = dragEvent('dragover')
    target.element.dispatchEvent(over2)
    expect(over2.defaultPrevented).toBe(true)
    await nextTick()
    expect(target.classes()).toContain('bg-accent-subtle')
    target.element.dispatchEvent(dragEvent('drop'))
    await nextTick()
    expect(plan.value).toEqual([['B'], ['A', 'C'], ['B', 'A', 'A']])
    // 放到別列時沒有效果
    wrapper!.find('[data-card="B:0"]').element.dispatchEvent(dragEvent('dragstart'))
    wrapper!.find('[data-cell="C:1"]').element.dispatchEvent(dragEvent('drop'))
    wrapper!.find('[data-cell="A:1"]').element.dispatchEvent(dragEvent('dragleave'))
    wrapper!.find('[data-card="A:1"]').element.dispatchEvent(dragEvent('dragend'))
    await nextTick()
    expect(plan.value![0]).toEqual(['B'])
  })

  it('唯讀、沒有需求、時段數不一致、expose、英文', async () => {
    const { inner } = mountIt({ readonly: true, modelValue: [['A', 'A', 'A', 'B', 'B', 'C']] })
    expect(wrapper!.find('[data-auto]').exists()).toBe(false)
    expect(countsOf('A')).toEqual([3, 0, 0]) // 缺的時段補空
    expect(wrapper!.find('[data-deviation]').classes()).toContain('text-danger')
    const start = dragEvent('dragstart')
    wrapper!.find('[data-card="A:0"]').element.dispatchEvent(start)
    expect(start.defaultPrevented).toBe(true)
    await wrapper!.find('[data-card="A:0"]').trigger('keydown', { key: 'ArrowRight' })
    expect(inner().emitted('move')).toBeUndefined()
    const api = inner().vm as unknown as { plan: () => string[][]; deviation: () => { max: number }; autoLevel: () => void }
    expect(api.plan()).toHaveLength(3)
    expect(api.deviation().max).toBeGreaterThan(1)
    wrapper!.unmount()
    mountIt({ products: [{ id: 'A', demand: 0 }] })
    expect(wrapper!.text()).toContain('沒有需求')
    wrapper!.unmount()
    mountIt({ slots: [] }, enUS)
    expect(wrapper!.findAll('[data-slot-total]')).toHaveLength(1)
    // 範例只有繁中文字：外層是外層為英文語系時，範例自己的文字仍是中文
    expect(wrapper!.text()).toMatch(/[\u4e00-\u9fff]/)
  })
})
