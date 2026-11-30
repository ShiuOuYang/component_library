import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptPickList from '@/components/library/ui/ChptPickList.vue'
import ChptScanInput from '@/components/library/ui/ChptScanInput.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { PickLine } from '@/components/library/shared/pickList'

const LINES: PickLine[] = [
  { id: 'a', partNo: 'C-104', description: '電容', required: 4, picked: 1, location: 'A-10', substitutes: ['C-104B'], lots: [{ lot: 'L1', qty: 1 }] },
  { id: 'b', partNo: 'R-1K', required: 2, location: 'A-2', unit: 'pcs' },
  { id: 'c', partNo: 'J-USB', required: 5, onHand: 2 },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS, lines: PickLine[] = LINES) {
  const model = ref<PickLine[]>(structuredClone(lines))
  const comp = () =>
    h(ChptPickList, {
      modelValue: model.value,
      'onUpdate:modelValue': (v: PickLine[]) => (model.value = v),
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { model, inner: () => wrapper!.findComponent(ChptPickList) }
}
const scan = async (value: string) => {
  wrapper!.findComponent(ChptScanInput).vm.$emit('scan', { value, raw: value, source: 'manual', status: 'ok', message: '', at: new Date() })
  await nextTick()
}
const order = () => wrapper!.findAll('[data-line]').map((l) => l.attributes('data-line'))

describe('ChptPickList', () => {
  it('依儲位排序、狀態、缺料、下一項', () => {
    mountIt({ title: '揀料單' })
    expect(order()).toEqual(['b', 'a', 'c']) // A-2、A-10、沒有儲位
    expect(wrapper!.find('[data-line="a"]').attributes('data-status')).toBe('partial')
    expect(wrapper!.find('[data-line="c"] [data-badge]').text()).toBe('缺料')
    expect(wrapper!.find('[data-line="c"]').text()).toContain('庫存 2')
    expect(wrapper!.find('[data-line="a"]').text()).toContain('替代料：C-104B')
    expect(wrapper!.find('[data-line="a"] [data-lots]').text()).toBe('批號：L1×1')
    expect(wrapper!.find('[data-line="b"] [data-qty]').text()).toBe('0 / 2 pcs')
    expect(wrapper!.find('[data-progress]').text()).toBe('0 / 3 項完成')
    expect(wrapper!.find('[data-short-count]').text()).toBe('1 項缺料')
    expect(wrapper!.find('[data-next]').text()).toBe('下一項：R-1K @ A-2')
    expect(wrapper!.find('[data-complete]').exists()).toBe(false)
  })

  it('掃碼：成功、擋下的各種情況、撤銷', async () => {
    const { model, inner } = mountIt()
    await scan('R-1K*2*LOT9')
    expect(model.value[1]).toMatchObject({ picked: 2, lots: [{ lot: 'LOT9', qty: 2 }] })
    expect(wrapper!.find('[data-feedback]').text()).toContain('R-1K +2（A-2）')
    expect(wrapper!.find('[data-line="b"]').attributes('data-status')).toBe('done')
    expect(wrapper!.find('[data-line="b"]').classes()).toContain('border-accent')
    await scan('R-1K')
    expect(wrapper!.find('[data-feedback]').text()).toContain('R-1K 已經揀完')
    await scan('C-104*9')
    expect(wrapper!.find('[data-feedback]').text()).toContain('C-104 超過需求，只差 3')
    await scan('XYZ')
    expect(wrapper!.find('[data-feedback]').text()).toContain('XYZ 不在這張揀料單上')
    await scan('*')
    expect(wrapper!.find('[data-feedback]').text()).toContain('無法解析的條碼')
    expect(inner().emitted('scan')).toHaveLength(5)
    // 撤銷
    await wrapper!.find('[data-undo]').trigger('click')
    expect(model.value[1].picked).toBeUndefined()
    expect(wrapper!.find('[data-feedback]').text()).toContain('已撤銷 R-1K 2')
    expect(wrapper!.find('[data-undo]').attributes('disabled')).toBeDefined()
  })

  it('替代料：確認或取消', async () => {
    const { model } = mountIt()
    await scan('C-104B*2')
    expect(wrapper!.find('[data-feedback]').text()).toContain('C-104B 是 C-104 的替代料，確認使用？')
    await wrapper!.find('[data-cancel-sub]').trigger('click')
    expect(wrapper!.find('[data-feedback]').exists()).toBe(false)
    expect(model.value[0].picked).toBe(1)
    await scan('C-104B*2')
    await wrapper!.find('[data-confirm-sub]').trigger('click')
    expect(model.value[0].picked).toBe(3)
    expect(wrapper!.find('[data-line="a"] [data-lots]').text()).toContain('—×2 (以替代料 C-104B)')
  })

  it('全部揀完送出 complete；排序與隱藏已完成', async () => {
    const { inner } = mountIt({}, undefined, [{ id: 'x', partNo: 'X', required: 1 }, { id: 'y', partNo: 'Y', required: 1, picked: 1 }])
    await wrapper!.find('[data-hide-done]').setValue(true)
    expect(order()).toEqual(['x'])
    await wrapper!.find('[data-hide-done]').setValue(false)
    await scan('X')
    expect(inner().emitted('complete')).toHaveLength(1)
    expect(wrapper!.find('[data-complete]').text()).toContain('揀料完成')
    expect(wrapper!.find('[data-next]').exists()).toBe(false)
    wrapper!.unmount()
    const m = mountIt()
    await wrapper!.find('[data-sort="order"]').trigger('click')
    expect(m.inner().emitted('update:sort')![0]).toEqual(['order'])
    expect(order()).toEqual(['a', 'b', 'c'])
  })

  it('允許超揀、唯讀、受控排序、expose、沒有項目、英文', async () => {
    const { model, inner } = mountIt({ allowOver: true, sort: 'order' })
    expect(order()).toEqual(['a', 'b', 'c'])
    await scan('C-104*9')
    expect(model.value[0].picked).toBe(10)
    const api = inner().vm as unknown as { scan: (v: string) => unknown; undo: () => void; summary: () => { done: number } }
    expect(api.summary().done).toBe(1)
    api.undo()
    await nextTick()
    expect(model.value[0].picked).toBe(1)
    api.undo() // 沒有可撤銷的
    wrapper!.unmount()
    const r = mountIt({ readonly: true })
    expect(wrapper!.findComponent(ChptScanInput).exists()).toBe(false)
    expect(wrapper!.find('[data-undo]').exists()).toBe(false)
    expect((r.inner().vm as unknown as { scan: (v: string) => unknown }).scan('R-1K')).toBeNull()
    wrapper!.unmount()
    mountIt({}, undefined, [])
    expect(wrapper!.text()).toContain('沒有揀料項目')
    wrapper!.unmount()
    mountIt({}, enUS)
    expect(wrapper!.find('[data-progress]').text()).toBe('0 of 3 lines done')
    expect(wrapper!.find('[data-line="c"] [data-badge]').text()).toBe('Short')
  })
})
