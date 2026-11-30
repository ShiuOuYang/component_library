import { afterEach, describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptShiftHandover from '@/components/library/ui/ChptShiftHandover.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { HandoverItem, HandoverShift } from '@/components/library/shared/handover'

const NOW = new Date(2026, 10, 30, 15, 5).getTime()
const SHIFTS: HandoverShift[] = [
  { id: 's1', label: '夜班', outgoing: '李', ackBy: '陳', ackAt: NOW - 3600_000, note: '夜班說明' },
  { id: 's2', label: '早班', outgoing: '陳' },
]
const ITEMS: HandoverItem[] = [
  { id: 'a', category: 'equipment', title: '吸嘴拋料', detail: '換吸嘴', shiftId: 's1', createdBy: '李' },
  { id: 'b', category: 'safety', title: '護欄鬆脫', shiftId: 's1', priority: 'high', createdBy: '李' },
  { id: 'c', category: 'quality', title: 'AOI 誤判', shiftId: 's1', closedShiftId: 's1', closedBy: '李', resolution: '已調整' },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const items = ref<HandoverItem[]>(structuredClone(ITEMS))
  const shifts = ref<HandoverShift[]>(structuredClone(SHIFTS))
  const comp = () =>
    h(ChptShiftHandover, {
      modelValue: items.value,
      'onUpdate:modelValue': (v: HandoverItem[]) => (items.value = v),
      shifts: shifts.value,
      'onUpdate:shifts': (v: HandoverShift[]) => (shifts.value = v),
      user: '王',
      now: NOW,
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { items, shifts, inner: () => wrapper!.findComponent(ChptShiftHandover) }
}
const section = (k: string) => wrapper!.find(`[data-section="${k}"]`)
const itemIds = (k: string) => section(k).findAll('[data-item]').map((i) => i.attributes('data-item'))

describe('ChptShiftHandover', () => {
  it('目前這一班：帶入未結事項、跨班數、待簽收', () => {
    mountIt({ title: '交接' })
    expect(wrapper!.find('[data-shift-label]').text()).toBe('早班（本班）')
    expect(wrapper!.text()).toContain('交班：陳')
    expect(wrapper!.find('[data-ack-status]').text()).toContain('待接班人簽收')
    expect(itemIds('carried')).toEqual(['b', 'a'])
    expect(section('carried').find('[data-item="b"] [data-high]').exists()).toBe(true)
    expect(section('carried').find('[data-item="a"] [data-age]').text()).toBe('已跨 1 班')
    expect(section('carried').find('[data-item="a"]').text()).toContain('由 李 登錄 · 夜班')
    expect(itemIds('added')).toEqual([])
    expect(section('added').text()).toContain('沒有事項')
    expect(wrapper!.find('[data-open-at-end]').text()).toBe('交給下一班 2 項未結')
    expect(wrapper!.find('[data-ack-warn]').text()).toBe('請確認重要事項：護欄鬆脫')
    expect(wrapper!.find('[data-next]').attributes('disabled')).toBeDefined()
  })

  it('新增、結案（含處理結果）、重新開啟', async () => {
    const { items, inner } = mountIt()
    await wrapper!.find('[data-new-category]').setValue('material')
    await wrapper!.find('[data-new-title]').setValue(' 缺料 C102 ')
    await wrapper!.find('[data-new-detail]').setValue('明早到料')
    await wrapper!.find('[data-new-high]').setValue(true)
    await wrapper!.find('[data-add-form]').trigger('submit')
    const added = items.value[items.value.length - 1]
    expect(added).toMatchObject({ category: 'material', title: '缺料 C102', detail: '明早到料', priority: 'high', shiftId: 's2', createdBy: '王' })
    expect(inner().emitted('add')).toHaveLength(1)
    expect(itemIds('added')).toEqual([added.id])
    expect((wrapper!.find('[data-new-title]').element as HTMLInputElement).value).toBe('')
    // 空白不新增
    await wrapper!.find('[data-add-form]').trigger('submit')
    expect(items.value).toHaveLength(4)
    // 結案
    await section('carried').find('[data-item="a"] [data-close]').trigger('click')
    await wrapper!.find('[data-resolution-input]').setValue('已更換')
    await wrapper!.find('[data-item="a"] form').trigger('submit')
    expect(items.value.find((i) => i.id === 'a')).toMatchObject({ closedShiftId: 's2', closedBy: '王', resolution: '已更換' })
    expect(inner().emitted('close')).toHaveLength(1)
    expect(itemIds('carried')).toEqual(['b'])
    expect(itemIds('closed')).toEqual(['a'])
    expect(section('closed').find('[data-resolution]').text()).toBe('已更換')
    expect(wrapper!.text()).toContain('「吸嘴拋料」已結案')
    // 取消結案
    await section('carried').find('[data-item="b"] [data-close]').trigger('click')
    expect(wrapper!.find('[data-resolution-input]').exists()).toBe(true)
    await section('carried').findAll('[data-item="b"] form button').at(1)!.trigger('click')
    expect(wrapper!.find('[data-resolution-input]').exists()).toBe(false)
    // 沒寫處理結果也能結案
    await section('carried').find('[data-item="b"] [data-close]').trigger('click')
    await wrapper!.find('[data-item="b"] form').trigger('submit')
    expect(items.value.find((i) => i.id === 'b')!.resolution).toBeUndefined()
    // 重新開啟
    await section('closed').find('[data-item="a"] [data-reopen]').trigger('click')
    expect(items.value.find((i) => i.id === 'a')).toMatchObject({ closedShiftId: null, closedBy: undefined, resolution: undefined })
    expect(itemIds('carried')).toContain('a')
  })

  it('分類篩選', async () => {
    mountIt()
    expect(wrapper!.find('[data-filter="all"]').text()).toContain('2')
    await wrapper!.find('[data-filter="safety"]').trigger('click')
    expect(wrapper!.find('[data-filter="safety"]').attributes('aria-pressed')).toBe('true')
    expect(itemIds('carried')).toEqual(['b'])
    await wrapper!.find('[data-filter="quality"]').trigger('click')
    expect(itemIds('carried')).toEqual([])
  })

  it('交班說明與簽收後鎖定', async () => {
    const { shifts, inner } = mountIt()
    await wrapper!.find('[data-note]').setValue('產出 4,800')
    expect(shifts.value[1].note).toBe('產出 4,800')
    expect((wrapper!.find('[data-ack-button]').element as HTMLButtonElement).disabled).toBe(true)
    await wrapper!.find('[data-ack-name]').setValue('林')
    await wrapper!.find('[data-ack] form').trigger('submit')
    expect(shifts.value[1]).toMatchObject({ ackBy: '林', ackAt: NOW })
    expect((inner().emitted('acknowledge')![0][0] as HandoverShift).ackBy).toBe('林')
    expect(wrapper!.find('[data-ack-status]').text()).toContain('已由 林 簽收（11/30 15:05）')
    expect(wrapper!.find('[data-ack]').exists()).toBe(false)
    expect(wrapper!.find('[data-add-form]').exists()).toBe(false)
    expect(wrapper!.find('[data-close]').exists()).toBe(false)
    expect(wrapper!.find('[data-locked]').exists()).toBe(true)
    expect(wrapper!.find('[data-note]').attributes('readonly')).toBeDefined()
    await wrapper!.find('[data-note]').setValue('改不了')
    expect(shifts.value[1].note).toBe('產出 4,800')
  })

  it('翻看之前的班次（唯讀）', async () => {
    const { inner } = mountIt()
    await wrapper!.find('[data-prev]').trigger('click')
    expect(inner().emitted('update:shiftId')![0]).toEqual(['s1'])
    expect(wrapper!.find('[data-shift-label]').text()).toBe('夜班')
    expect(wrapper!.find('[data-prev]').attributes('disabled')).toBeDefined()
    expect(wrapper!.find('[data-ack-status]').text()).toContain('已由 陳 簽收')
    expect(itemIds('added')).toEqual(['b', 'a'])
    expect(itemIds('closed')).toEqual(['c'])
    expect(wrapper!.find('[data-add-form]').exists()).toBe(false)
    expect((wrapper!.find('[data-note]').element as HTMLTextAreaElement).value).toBe('夜班說明')
    await wrapper!.find('[data-next]').trigger('click')
    expect(wrapper!.find('[data-shift-label]').text()).toBe('早班（本班）')
  })

  it('受控 shiftId、唯讀、沒有班次、expose、英文', async () => {
    mountIt({ shiftId: 's1', readonly: true })
    expect(wrapper!.find('[data-shift-label]').text()).toBe('夜班')
    expect(wrapper!.find('[data-locked]').exists()).toBe(false)
    wrapper!.unmount()
    mountIt({ shifts: [] })
    expect(wrapper!.find('[data-section]').exists()).toBe(false)
    wrapper!.unmount()
    const { inner } = mountIt()
    const api = inner().vm as unknown as { add: () => unknown; view: () => { openAtEnd: number } }
    expect(api.add()).toBeNull()
    expect(api.view().openAtEnd).toBe(2)
    wrapper!.unmount()
    mountIt({}, enUS)
    expect(wrapper!.find('[data-shift-label]').text()).toBe('早班(current)')
    expect(section('carried').find('[data-item="a"] [data-age]').text()).toBe('Open for 1 shift')
    expect(wrapper!.find('[data-open-at-end]').text()).toBe('2 open items for the next shift')
  })
})
