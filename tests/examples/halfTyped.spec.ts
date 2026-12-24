import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, type Ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import MetricTreeChart from '@/components/library/charts/MetricTreeChart.vue'
import Chpt8DReport from '@/examples/Chpt8DReport.vue'
import ChptDefectAnnotator from '@/examples/ChptDefectAnnotator.vue'
import ChptHourlyBoard from '@/examples/ChptHourlyBoard.vue'
import ChptLabelDesigner from '@/examples/ChptLabelDesigner.vue'
import ChptRecipeEditor from '@/examples/ChptRecipeEditor.vue'
import ChptShiftHandover from '@/examples/ChptShiftHandover.vue'
import { type } from '../shared/ime'

/**
 * 離開才收的輸入框（@change），打到一半的字：
 * 畫面更新時還在；換了一筆時不帶到下一筆；點別處讓輸入框不見之前先收下
 */
let w: VueWrapper
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300, x: 0, y: 0, toJSON: () => ({}) })
})
afterEach(() => {
  w?.unmount()
  vi.restoreAllMocks()
})
const field = (selector: string) => w.find<HTMLInputElement>(selector).element
const show = (node: () => ReturnType<typeof h>) => {
  w = mount({ render: node }, { attachTo: document.body })
}
/** 跟瀏覽器一樣：內容改過、離開時先送 change */
async function leave(el: HTMLInputElement) {
  el.dispatchEvent(new Event('change', { bubbles: true }))
  el.blur()
  await flushPromises()
}
async function pointerDown(el: Element) {
  const event = new Event('pointerdown', { bubbles: true, cancelable: true })
  for (const [k, v] of Object.entries({ pointerId: 1, pointerType: 'mouse', button: 0, clientX: 5, clientY: 5 })) Object.defineProperty(event, k, { value: v })
  el.dispatchEvent(event)
  await nextTick()
}

describe('打到一半畫面更新，字還在', () => {
  it('ChptHourlyBoard：每 30 秒更新一次現在時間', async () => {
    const now = ref(new Date('2026-12-24T09:10:00').getTime())
    show(() => h(ChptHourlyBoard, { now: now.value, slots: [{ id: 'a', start: '08:00', end: '09:00', plan: 100, actual: 90 }, { id: 'b', start: '09:00', end: '10:00', plan: 100 }] as never, showNote: true }))
    const el = field('input')
    await type(el, '7')
    const typed = el.value
    now.value += 30_000
    await nextTick()
    expect(el.value).toBe(typed)
    expect(document.activeElement).toBe(el)
  })

  it('ChptDefectAnnotator：在圖上按下去時取消選取', async () => {
    show(() => h(ChptDefectAnnotator, { src: 'a.png', defectTypes: [{ value: 'short', label: '短路', color: 'red' }], modelValue: [{ id: '1', type: 'short', x: 10, y: 10, w: 10, h: 10 }] as never }))
    const el = field('input')
    await type(el, '打一半')
    await pointerDown(w.find('[role="group"][tabindex="0"]').element)
    expect(el.value).toBe('打一半')
    await leave(el)
    expect(w.findComponent(ChptDefectAnnotator).emitted('update:modelValue')!.at(-1)).toEqual([[expect.objectContaining({ id: '1', note: '打一半' })]])
  })
})

describe('打到一半換了一筆，不帶到下一筆', () => {
  it('ChptLabelDesigner：選了別的元素', async () => {
    const text = (id: string) => ({ id, type: 'text', x: 1, y: 1, width: 20, height: 5, text: '同樣的字', fontSize: 10 })
    show(() => h(ChptLabelDesigner, { modelValue: { width: 60, height: 40, elements: [text('a'), text('b')] } as never }))
    const vm = w.findComponent(ChptLabelDesigner).vm as unknown as { select: (ids: string[]) => void }
    vm.select(['a'])
    await nextTick()
    await type(field('[data-prop="text"]'), '打一半')
    vm.select(['b'])
    await nextTick()
    expect(field('[data-prop="text"]').value).toBe('同樣的字')
  })

  it('Chpt8DReport：換了步驟', async () => {
    show(() => h(Chpt8DReport, { modelValue: { title: 'T', steps: {} } as never, initialStep: 'd0' }))
    await type(field('[data-field="text"]'), '打一半')
    w.find<HTMLElement>('button[data-step="d8"]').element.click()
    await nextTick()
    expect(field('[data-field="text"]').value).toBe('')
  })

  it('ChptRecipeEditor：換了配方', async () => {
    const target = ref('R-1')
    show(() => h(ChptRecipeEditor, { target: target.value, params: [{ key: 'peak', label: '迴焊區' }], modelValue: { peak: 245 } }))
    await type(field('[data-input]'), '9')
    target.value = 'R-2'
    await nextTick()
    expect(field('[data-input]').value).toBe('245')
  })

  it('ChptShiftHandover：換了班', async () => {
    const shiftId = ref('s1')
    const shifts = ['s1', 's2'].map((id) => ({ id, label: id }))
    show(() => h(ChptShiftHandover, { modelValue: [], shifts, shiftId: shiftId.value }))
    await type(field('[data-note]'), '打一半')
    shiftId.value = 's2'
    await nextTick()
    expect(field('[data-note]').value).toBe('')
  })

  it('MetricTreeChart：模擬的數值', async () => {
    const root = { id: 'r', label: 'R', value: 200, operator: '+', children: [{ id: 'a', label: 'A', value: 100 }, { id: 'b', label: 'B', value: 100 }] }
    const selected: Ref<string> = ref('a')
    show(() => h(MetricTreeChart, { data: root as never, selected: selected.value, simulatable: true }))
    await type(field('[data-sim-input]'), '9')
    selected.value = 'b'
    await nextTick()
    expect(field('[data-sim-input]').value).toBe('100')
  })
})

describe('點別處讓輸入框不見之前，先收下打到一半的字', () => {
  it('ChptLabelDesigner：點空白處取消選取', async () => {
    const model = ref({ width: 60, height: 40, elements: [{ id: 'a', type: 'text', x: 1, y: 1, width: 20, height: 5, text: 'A', fontSize: 10 }] })
    show(() => h(ChptLabelDesigner, { modelValue: model.value as never, 'onUpdate:modelValue': (v: unknown) => (model.value = v as typeof model.value) }))
    const vm = w.findComponent(ChptLabelDesigner).vm as unknown as { select: (ids: string[]) => void }
    vm.select(['a'])
    await nextTick()
    const el = field('[data-prop="text"]')
    await type(el, 'B')
    // 焦點離開輸入框時瀏覽器會送 change
    el.addEventListener('blur', () => void leave(el), { once: true })
    await pointerDown(w.find('[data-label-svg]').element)
    await flushPromises()
    expect(w.find('[data-prop="text"]').exists()).toBe(false)
    expect(model.value.elements[0].text).toBe('AB')
  })
})
