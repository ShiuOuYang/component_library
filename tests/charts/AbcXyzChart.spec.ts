import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import AbcXyzChart from '@/components/library/charts/AbcXyzChart.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { AbcXyzItem } from '@/components/library/charts/utils/abcXyz'

const ITEMS: AbcXyzItem[] = [
  { id: 'a', name: 'Alpha', demand: [10, 10], unitCost: 5 }, // 100
  { id: 'b', name: 'Beta', demand: [0, 20], unitCost: 3 }, // 60
  { id: 'c', name: 'Gamma', demand: [0, 0, 30], unitCost: 1 }, // 30
  { id: 'd', name: 'Delta', demand: [5, 5] }, // 10
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(AbcXyzChart, { props: { items: ITEMS, ...props }, attachTo: document.body }))
const cell = (k: string) => w!.find(`[data-cell="${k}"]`)

describe('AbcXyzChart', () => {
  it('摘要、矩陣、柏拉圖', () => {
    mountIt({ title: 'Parts' })
    expect(w!.find('h3').text()).toBe('Parts')
    expect(w!.find('[data-summary]').text()).toContain('200')
    expect(w!.find('[data-a-summary]').text()).toBe('50% 的料號占 80% 金額')
    expect(cell('AX').text()).toContain('1 項')
    expect(cell('AX').find('[data-cell-share]').text()).toBe('50%')
    expect(cell('AY').attributes('aria-label')).toContain('AY：1 項，30%（金額占比）')
    expect(cell('BZ').text()).toContain('1 項')
    expect(cell('CX').text()).toContain('1 項')
    expect(w!.findAll('[data-bar]')).toHaveLength(4)
    expect(w!.find('[data-cum-line]').attributes('d')).toMatch(/^M/)
    expect(w!.find('[data-detail]').exists()).toBe(false)
    expect(w!.find('[data-pareto]').attributes('width')).toBe(String(860 - 332 - 16))
  })

  it('選取格子：明細、策略、再按一次取消、鍵盤', async () => {
    mountIt()
    await cell('AX').trigger('click')
    expect(w!.emitted('update:selected')![0]).toEqual(['AX'])
    expect(cell('AX').attributes('aria-pressed')).toBe('true')
    expect(w!.find('[data-strategy]').text()).toContain('自動補貨')
    expect(w!.find('[data-row="a"]').text()).toContain('Alpha')
    expect(w!.find('[data-row="a"]').text()).toContain('0.00')
    expect(w!.find('[data-bar="b"]').attributes('fill-opacity')).toBe('0.2')
    await cell('AX').trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('update:selected')![1]).toEqual([null])
    expect(w!.find('[data-detail]').exists()).toBe(false)
    expect(w!.text()).toContain('已取消選取')
    await cell('CZ').trigger('keydown', { key: ' ' })
    expect(w!.find('[data-detail]').text()).toContain('這一格沒有料號')
    // 外部改 selected
    await w!.setProps({ selected: 'BZ' })
    expect(w!.find('[data-row="c"]').text()).toContain('Gamma')
  })

  it('調整門檻：互推、忽略清空、v-model', async () => {
    mountIt()
    const inputs = () => w!.findAllComponents(ChptInputNumber)
    inputs()[0].vm.$emit('update:modelValue', 96)
    await nextTick()
    expect(w!.emitted('update:thresholds')![0][0]).toEqual({ abc: [0.96, 0.97], xyz: [0.5, 1] })
    inputs()[1].vm.$emit('update:modelValue', 50)
    await nextTick()
    expect(w!.emitted('update:thresholds')![1][0]).toMatchObject({ abc: [0.49, 0.5] })
    inputs()[2].vm.$emit('update:modelValue', 1.2)
    await nextTick()
    expect(w!.emitted('update:thresholds')![2][0]).toMatchObject({ xyz: [1.2, 1.25] })
    inputs()[3].vm.$emit('update:modelValue', 0.5)
    await nextTick()
    expect(w!.emitted('update:thresholds')![3][0]).toMatchObject({ xyz: [0.45, 0.5] })
    inputs()[0].vm.$emit('update:modelValue', null)
    inputs()[2].vm.$emit('update:modelValue', null)
    expect(w!.emitted('update:thresholds')).toHaveLength(4)
    // 外部給門檻
    await w!.setProps({ thresholds: { abc: [0.3, 0.6] } })
    expect((w!.vm as unknown as { thresholds: () => unknown }).thresholds()).toEqual({ abc: [0.3, 0.6], xyz: [0.5, 1] })
    expect(cell('AX').text()).toContain('1 項')
    expect(cell('BY').text()).toContain('1 項')
  })

  it('唯讀、空狀態、明細上限、金額格式、窄寬度、expose、英文', () => {
    const many: AbcXyzItem[] = Array.from({ length: 70 }, (_, i) => ({ id: `p${i}`, demand: [3, 3], unitCost: 1 }))
    mountIt({ items: many, readonly: true, selected: 'AX', listLimit: 5, valueFormat: (v: number) => `$${v}`, width: 500 })
    expect(w!.find('[data-thresholds]').exists()).toBe(false)
    expect(w!.findAll('[data-row]')).toHaveLength(5)
    expect(w!.find('[data-more]').text()).toMatch(/還有 \d+ 項/)
    expect(w!.find('[data-row="p0"]').text()).toContain('$6')
    expect(w!.find('[data-pareto]').attributes('width')).toBe('500')
    expect((w!.vm as unknown as { result: () => { rows: unknown[] } }).result().rows).toHaveLength(70)
    w!.unmount()
    mountIt({ items: [] })
    expect(w!.text()).toContain('沒有料號資料')
    expect(w!.find('[data-matrix]').exists()).toBe(false)
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(AbcXyzChart, { items: ITEMS }) }) })
    expect(w.find('[data-a-summary]').text()).toBe('50% of items, 80% of value')
  })
})
