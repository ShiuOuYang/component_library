import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptNcrDisposition from '@/components/library/ui/ChptNcrDisposition.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { DispositionLine, NcrInfo } from '@/components/library/shared/ncrDisposition'

const NCR: NcrInfo = { no: 'NCR-1', part: 'P-100', lot: 'L1', ngQty: 100, unitCost: 200, description: '氣孔' }

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(initial: DispositionLine[] = [], props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const lines = ref<DispositionLine[]>(initial)
  const comp = () =>
    h(ChptNcrDisposition, {
      ncr: NCR,
      modelValue: lines.value,
      'onUpdate:modelValue': (v: DispositionLine[]) => (lines.value = v),
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { lines, inner: () => wrapper!.findComponent(ChptNcrDisposition) }
}
const line = (i: number) => wrapper!.findAll('[data-line]')[i]

describe('ChptNcrDisposition', () => {
  it('單頭、空狀態、新增處置（預設帶入剩餘數量）', async () => {
    const { lines } = mountIt()
    expect(wrapper!.find('[data-ncr]').text()).toContain('P-100')
    expect(wrapper!.text()).toContain('氣孔')
    expect(wrapper!.find('[data-empty]').exists()).toBe(true)
    expect(wrapper!.find('[data-submit]').attributes('disabled')).toBeDefined()
    expect(wrapper!.find('[data-issues]').text()).toBe('至少要有一項處置')
    await wrapper!.find('[data-add="scrap"]').trigger('click')
    expect(lines.value).toEqual([expect.objectContaining({ type: 'scrap', qty: 100 })])
    expect(wrapper!.find('[data-status]').text()).toBe('數量相符')
    expect(wrapper!.text()).toContain('已新增處置：報廢')
    // 已經分配完：再新增的數量是 0
    await wrapper!.find('[data-add="rework"]').trigger('click')
    expect(lines.value[1]).toMatchObject({ type: 'rework', qty: 0 })
    expect(line(1).text()).toContain('數量要是正整數')
  })

  it('分配不足、超過、填滿剩餘、刪除', async () => {
    const { lines } = mountIt([
      { id: 'a', type: 'rework', qty: 50, costPerUnit: 20 },
      { id: 'b', type: 'scrap', qty: 20 },
    ])
    expect(wrapper!.find('[data-allocated]').text()).toBe('已分配 70 / 100')
    expect(wrapper!.find('[data-status]').text()).toBe('還差 30 件未分配')
    expect(wrapper!.findAll('[data-seg]').map((s) => s.attributes('data-seg'))).toEqual(['rework', 'scrap'])
    expect(wrapper!.find('[data-bar]').attributes('aria-label')).toBe('已分配 70 / 100、重工 50 件、報廢 20 件')
    expect(line(0).find('[data-line-cost]').text()).toBe('損失 1,000')
    await line(1).find('[data-fill]').trigger('click')
    expect(lines.value[1].qty).toBe(50)
    expect(wrapper!.find('[data-fill]').exists()).toBe(false)
    // 改數量 → 超過
    await wrapper!.findAllComponents(ChptInputNumber)[0].vm.$emit('update:modelValue', 60)
    await nextTick()
    expect(wrapper!.find('[data-status]').text()).toBe('超過不良數 10 件')
    expect(wrapper!.find('[data-issues]').text()).toBe('超過不良數 10 件')
    await line(0).find('[data-remove]').trigger('click')
    expect(lines.value.map((l) => l.id)).toEqual(['b'])
    expect(wrapper!.text()).toContain('已刪除處置：重工')
  })

  it('依處置顯示欄位、特採理由、退供應商、金額與簽核、送出', async () => {
    const { lines, inner } = mountIt([{ id: 'a', type: 'scrap', qty: 100 }], { currency: 'TWD', roleLabels: { qa: 'QA 課長' } })
    expect(line(0).find('[data-cost-per-unit]').exists()).toBe(false)
    // 換成特採
    await wrapper!.findAllComponents(ChptSelect)[0].vm.$emit('update:modelValue', 'uai')
    await nextTick()
    expect(lines.value[0].type).toBe('uai')
    expect(line(0).text()).toContain('特採要填理由')
    expect(wrapper!.find('[data-submit]').attributes('disabled')).toBeDefined()
    await wrapper!.findAllComponents(ChptInput)[0].vm.$emit('update:modelValue', '客戶同意')
    await nextTick()
    expect(wrapper!.find('[data-submit]').attributes('disabled')).toBeUndefined()
    expect(wrapper!.findAll('[data-role]').map((r) => r.attributes('data-role'))).toEqual(['qa', 'customer'])
    expect(wrapper!.find('[data-role="qa"]').text()).toContain('QA 課長')
    expect(wrapper!.find('[data-role="customer"]').text()).toContain('客戶')
    // 換成退供應商：要指定供應商
    await wrapper!.findAllComponents(ChptSelect)[0].vm.$emit('update:modelValue', 'rtv')
    await nextTick()
    expect(line(0).text()).toContain('要指定供應商')
    await line(0).findComponent(ChptInput).vm.$emit('update:modelValue', 'ACME')
    await nextTick()
    expect(wrapper!.find('[data-recoverable]').text()).toContain('20,000')
    expect(line(0).find('[data-line-cost]').text()).toContain('可求償')
    // 換成重工：每件成本
    await wrapper!.findAllComponents(ChptSelect)[0].vm.$emit('update:modelValue', 'rework')
    await nextTick()
    await line(0).findAllComponents(ChptInputNumber)[1].vm.$emit('update:modelValue', 600)
    await nextTick()
    expect(wrapper!.find('[data-total]').text()).toContain('60,000')
    expect(wrapper!.find('[data-role="plantManager"]').text()).toContain('損失達')
    await line(0).findAllComponents(ChptInputNumber)[1].vm.$emit('update:modelValue', null)
    await line(0).findAllComponents(ChptInputNumber)[0].vm.$emit('update:modelValue', null)
    await nextTick()
    expect(lines.value[0]).toMatchObject({ qty: 0, costPerUnit: undefined })
    await line(0).findAllComponents(ChptInputNumber)[0].vm.$emit('update:modelValue', 100)
    await nextTick()
    await wrapper!.find('[data-submit]').trigger('click')
    const payload = inner().emitted('submit')![0][0] as { lines: DispositionLine[]; approvers: { role: string }[] }
    expect(payload.lines).toHaveLength(1)
    expect(payload.approvers.map((a) => a.role)).toEqual(['production', 'qa'])
    expect(wrapper!.text()).toContain('已送出簽核')
  })

  it('唯讀、限制處置方式、expose、英文', async () => {
    const { inner } = mountIt([{ id: 'a', type: 'scrap', qty: 30 }], { readonly: true, types: ['scrap', 'rework', 'bogus'] })
    expect(wrapper!.find('[data-add="scrap"]').exists()).toBe(false)
    expect(wrapper!.find('[data-submit]').exists()).toBe(false)
    expect(wrapper!.find('[data-remove]').exists()).toBe(false)
    const api = inner().vm as unknown as { check: () => { remaining: number }; cost: () => { total: number }; approvers: () => unknown[] }
    expect(api.check().remaining).toBe(70)
    expect(api.cost().total).toBe(6000)
    expect(api.approvers()).toHaveLength(1)
    // 唯讀時編輯沒有作用
    await wrapper!.findAllComponents(ChptInputNumber)[0].vm.$emit('update:modelValue', 99)
    expect(inner().emitted('update:modelValue')).toBeUndefined()
    wrapper!.unmount()
    mountIt([], { types: ['scrap', 'rework'] }, enUS)
    expect(wrapper!.findAll('[data-add]').map((b) => b.attributes('data-add'))).toEqual(['scrap', 'rework'])
    expect(wrapper!.text()).toContain('Nonconforming material disposition')
    expect(wrapper!.find('[data-status]').text()).toBe('100 still unallocated')
  })
})
