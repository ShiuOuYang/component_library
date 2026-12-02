import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptSerialRange from '@/components/library/ui/ChptSerialRange.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { SerialAllocation } from '@/components/library/shared/serialRange'

const ALLOCS: SerialAllocation[] = [
  { id: 'r1', prefix: 'SN', start: 1, end: 10, width: 3, workOrder: 'WO-1' },
  { id: 'r2', prefix: 'SN', start: 9, end: 20, width: 3 },
]
const USED = ['SN001', 'SN002', 'SN004', 'SN004', 'SN050', 'X-ERR']

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const allocations = ref<SerialAllocation[]>(structuredClone(ALLOCS))
  const comp = () =>
    h(ChptSerialRange, { allocations: allocations.value, 'onUpdate:allocations': (v: SerialAllocation[]) => (allocations.value = v), used: USED, ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { allocations, inner: () => wrapper!.findComponent(ChptSerialRange) }
}
const range = (id: string) => wrapper!.find(`[data-range="${id}"]`)

describe('ChptSerialRange', () => {
  it('摘要、問題清單、每段統計與跳號', () => {
    mountIt({ title: 'SN' })
    expect(wrapper!.find('h3').text()).toBe('SN')
    expect(wrapper!.find('[data-summary]').text()).toContain('22')
    expect(wrapper!.find('[data-issue-count]').text()).toBe('4 個問題')
    expect(wrapper!.find('[data-overlap]').text()).toBe('WO-1 與 SN009 – SN020 重疊：SN009 – SN010')
    expect(wrapper!.find('[data-duplicates]').text()).toBe('1 個序號重複使用：SN004')
    expect(wrapper!.find('[data-out-of-range]').text()).toContain('SN050')
    expect(wrapper!.find('[data-unparsable]').text()).toContain('X-ERR')
    expect(range('r1').find('[data-range-stat]').text()).toBe('已用 3 / 10，跳號 1，剩 6')
    expect(range('r1').find('[data-gap-list]').text()).toBe('跳號：SN003')
    expect(range('r1').findAll('[data-gap-mark]')).toHaveLength(1)
    expect(range('r1').find('[data-used-bar]').exists()).toBe(true)
    expect(range('r2').find('[data-used-bar]').exists()).toBe(false)
    expect(range('r2').find('[data-gap-list]').exists()).toBe(false)
  })

  it('配發下一段（帶入補零位數、工單）', async () => {
    const { allocations, inner } = mountIt()
    expect(wrapper!.find('[data-preview]').text()).toBe('將配發 SN021 – SN1020')
    wrapper!.findAllComponents(ChptInputNumber)[0].vm.$emit('update:modelValue', 5)
    wrapper!.findAllComponents(ChptInput)[1].vm.$emit('update:modelValue', ' WO-9 ')
    await nextTick()
    expect(wrapper!.find('[data-preview]').text()).toBe('將配發 SN021 – SN025')
    await wrapper!.find('[data-allocate-btn]').trigger('click')
    expect(allocations.value[2]).toMatchObject({ prefix: 'SN', start: 21, end: 25, width: 3, workOrder: 'WO-9' })
    expect((inner().emitted('allocate')![0][0] as SerialAllocation).start).toBe(21)
    expect(wrapper!.text()).toContain('已配發 SN021 – SN025')
    // 新前綴、沒有工單
    wrapper!.findAllComponents(ChptInput)[0].vm.$emit('update:modelValue', 'NEW')
    await nextTick()
    await wrapper!.find('[data-allocate-btn]').trigger('click')
    expect(allocations.value[3]).toEqual({ id: expect.any(String), prefix: 'NEW', start: 1, end: 5 })
    // 數量清空：不能配發
    wrapper!.findAllComponents(ChptInputNumber)[0].vm.$emit('update:modelValue', null)
    await nextTick()
    expect(wrapper!.find('[data-allocate-btn]').attributes('disabled')).toBeDefined()
  })

  it('沒有問題、唯讀、空狀態、預覽上限、expose、英文', () => {
    const { inner } = mountIt({ allocations: [{ id: 'r', prefix: 'A', start: 1, end: 3 }], used: ['A1', 'A2'], readonly: true })
    expect(wrapper!.find('[data-issue-count]').text()).toBe('沒有重疊或重複')
    expect(wrapper!.find('[data-issues]').exists()).toBe(false)
    expect(wrapper!.find('[data-allocate]').exists()).toBe(false)
    expect((inner().vm as unknown as { check: () => { ranges: unknown[] } }).check().ranges).toHaveLength(1)
    wrapper!.unmount()
    mountIt({ allocations: [] })
    expect(wrapper!.text()).toContain('還沒有配發序號區間')
    wrapper!.unmount()
    mountIt({ allocations: [{ id: 'r', prefix: 'A', start: 9, end: 1 }], used: ['A1', 'A2', 'A3'], previewLimit: 2 })
    expect(wrapper!.find('[data-invalid]').text()).toContain('起號 9 大於訖號 1')
    expect(wrapper!.find('[data-out-of-range]').text()).toBe('3 個序號不在任何配發區間內：A1、A2…')
    wrapper!.unmount()
    mountIt({}, enUS)
    expect(wrapper!.find('[data-issue-count]').text()).toBe('4 issues')
  })
})
