import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, reactive, type Component } from 'vue'
import ChptCalendar from '@/components/library/ui/ChptCalendar.vue'
import ChptCarousel from '@/components/library/ui/ChptCarousel.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptInputTag from '@/components/library/ui/ChptInputTag.vue'
import ChptMasterDetail from '@/components/library/ui/ChptMasterDetail.vue'
import ChptModal from '@/components/library/ui/ChptModal.vue'
import ChptOrgChart from '@/components/library/ui/ChptOrgChart.vue'
import ChptPopover from '@/components/library/ui/ChptPopover.vue'
import ChptSortableList from '@/components/library/ui/ChptSortableList.vue'
import ChptStepForm from '@/components/library/ui/ChptStepForm.vue'
import ChptTour from '@/components/library/ui/ChptTour.vue'
import ChptTree from '@/components/library/ui/ChptTree.vue'
import ChptDrawer from '@/components/library/ui/ChptDrawer.vue'
import ChptEquipmentWall from '@/examples/ChptEquipmentWall.vue'
import { imeKey } from '../shared/ime'

/** 使用者放進插槽的控制項 */
const controls = () => [
  h('input', { 'data-in': 'text' }),
  h('textarea', { 'data-in': 'area' }),
  h('select', { 'data-in': 'select' }, [h('option', 'a')]),
  h('input', { type: 'checkbox', 'data-in': 'check' }),
  h('button', { type: 'button', 'data-in': 'button' }, h('span', '編輯')),
]
const AB = [
  { id: 'a', key: 'a', label: 'A', name: 'A', status: 'run', children: [] },
  { id: 'b', key: 'b', label: 'B', name: 'B', status: 'idle', children: [] },
]
type Case = [string, Component, Record<string, unknown>, string, arrow?: string]
const CASES: Case[] = [
  ['ChptTree 的 label', ChptTree as Component, { data: AB }, 'label', 'ArrowDown'],
  ['ChptTree 的 extra', ChptTree as Component, { data: AB }, 'extra', 'ArrowDown'],
  ['ChptMasterDetail 的 item', ChptMasterDetail as Component, { items: AB, itemKey: 'id' }, 'item', 'ArrowDown'],
  ['ChptOrgChart 的 node', ChptOrgChart as Component, { data: { id: 'r', label: 'R', children: AB } }, 'node', 'ArrowDown'],
  ['ChptSortableList 的 item（整列可拖）', ChptSortableList as Component, { modelValue: AB, handle: false }, 'item', 'ArrowDown'],
  ['ChptCalendar 的 date-cell', ChptCalendar as Component, {}, 'date-cell', 'ArrowDown'],
  ['ChptCarousel', ChptCarousel as Component, { items: AB }, 'default', 'ArrowRight'],
  ['ChptTour 的 content', ChptTour as Component, { open: true, steps: [{ title: 'A' }, { title: 'B' }] }, 'content', 'ArrowRight'],
  ['ChptEquipmentWall 的 extra', ChptEquipmentWall as Component, { items: AB }, 'extra', 'ArrowDown'],
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  document.body.innerHTML = ''
})
const press = (el: Element, key: string) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  el.dispatchEvent(event)
  return event.defaultPrevented
}
const inner = (name: string) => document.querySelector<HTMLElement>(`[data-in="${name}"]`)!

describe('放在裡面的輸入框、按鈕，按鍵不被外層拿走', () => {
  it.each(CASES)('%s', async (_, component, props, slot, arrow) => {
    w = mount(component, { props: props as never, slots: { [slot]: controls }, attachTo: document.body })
    await flushPromises()
    const keys = [' ', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'b', '*']
    for (const name of ['text', 'area', 'select']) expect([name, keys.filter((k) => press(inner(name), k))]).toEqual([name, []])
    // 按鈕、勾選框只用 Enter 和空白鍵；方向鍵照樣給外層移動
    for (const name of ['check', 'button']) {
      expect([name, [' ', 'Enter'].filter((k) => press(inner(name), k))]).toEqual([name, []])
      expect([name, press(inner(name), arrow!)]).toEqual([name, true])
    }
  })
})

describe('欄位自己用掉的 Enter 不換步驟', () => {
  it('ChptStepForm 裡的 ChptInputTag：加標籤；一般的欄位、沒打字時照樣到下一步', async () => {
    const model = reactive({ tags: [] as string[] })
    w = mount(ChptStepForm, {
      props: { model, steps: [{ key: 'a', title: 'A' }, { key: 'b', title: 'B' }] } as never,
      slots: { 'step-a': () => [h(ChptInputTag, { modelValue: model.tags, 'onUpdate:modelValue': (v: string[]) => (model.tags = v) })] },
      attachTo: document.body,
    })
    const input = w.find('input')
    const step = () => w!.find('[data-step-nav="b"]').attributes('aria-current')
    await input.setValue('急件')
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(model.tags).toEqual(['急件'])
    expect(step()).toBeUndefined()
    await imeKey(input.element, 'Enter')
    await imeKey(input.element, 'Enter', true)
    expect(step()).toBeUndefined()
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(step()).toBe('step')
  })
})

describe('輸入法取消選字的 Esc 不關外層，真的按 Esc 才關', () => {
  const field = () => h(ChptInput, { modelValue: 'A', 'data-in': 'field' })
  it.each([
    ['ChptModal', ChptModal, { modelValue: true, title: 'A' }, 'default', 'update:modelValue'],
    ['ChptDrawer', ChptDrawer, { modelValue: true, title: 'A' }, 'default', 'update:modelValue'],
    ['ChptPopover', ChptPopover, { open: true, title: 'A' }, 'content', 'update:open'],
    ['ChptTour', ChptTour, { open: true, steps: [{ title: 'A' }] }, 'content', 'update:open'],
    ['ChptMasterDetail', ChptMasterDetail, { items: AB, itemKey: 'id', modelValue: 'a', mode: 'stack' }, 'detail', 'back'],
  ] as [string, Component, Record<string, unknown>, string, string][])('%s', async (_, component, props, slot, closed) => {
    w = mount(component, { props: props as never, slots: { default: () => h('i'), [slot]: field }, attachTo: document.body })
    await flushPromises()
    const input = document.querySelector<HTMLInputElement>('input')!
    input.focus()
    await imeKey(input, 'Escape')
    await imeKey(input, 'Escape', true)
    await flushPromises()
    expect(w.emitted(closed)).toBeUndefined()
    // 用 Tab 選候選字：最後一個欄位也不跳回第一個
    expect(await imeKey(input, 'Tab')).toBe(false)
    expect(document.activeElement).toBe(input)
    press(input, 'Escape')
    await flushPromises()
    expect(w.emitted(closed)).toHaveLength(1)
  })
})
