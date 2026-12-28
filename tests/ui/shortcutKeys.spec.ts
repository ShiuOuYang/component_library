import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, type Component } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptAlarmCenter from '@/examples/ChptAlarmCenter.vue'
import ChptChecklist from '@/examples/ChptChecklist.vue'
import ChptHeijunkaBox from '@/examples/ChptHeijunkaBox.vue'
import ChptLabelDesigner from '@/examples/ChptLabelDesigner.vue'
import ChptAutocomplete from '@/components/library/ui/ChptAutocomplete.vue'
import ChptCascader from '@/components/library/ui/ChptCascader.vue'
import ChptDropdown from '@/components/library/ui/ChptDropdown.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import ChptRate from '@/components/library/ui/ChptRate.vue'
import ChptScheduler from '@/components/library/ui/ChptScheduler.vue'
import ChptSegmented from '@/components/library/ui/ChptSegmented.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptTable from '@/components/library/ui/ChptTable.vue'
import ChptTrayMap from '@/components/library/ui/ChptTrayMap.vue'
import ChptTreeSelect from '@/components/library/ui/ChptTreeSelect.vue'

/**
 * 按瀏覽器的快捷鍵不會改到資料：以前只看按了哪個鍵，Ctrl + A（全選）變成確認警報、
 * Alt + ←（上一頁）變成把行程搬到前一天。每一項都附上不按 Ctrl、Alt 時會改到什麼，證明按的是對的地方
 */
interface Case {
  what: string
  component: Component
  /** v-model 的名字，預設 modelValue */
  model?: string
  value: unknown
  props?: Record<string, unknown>
  at: string
  key: string
  mod: 'ctrlKey' | 'altKey' | 'metaKey'
}

const NOW = Date.UTC(2026, 10, 23, 8, 0)
const ALARMS = [{ id: 'a', title: '吸嘴真空異常', severity: 'critical', raisedAt: NOW - 60_000 }]
const alarm = { component: ChptAlarmCenter as Component, value: ALARMS, props: { now: NOW, operator: '王' }, at: 'li[aria-expanded]' }
const options = [{ value: 1, label: '一' }, { value: 2, label: '二' }, { value: 3, label: '三' }]
const EVENTS = [{ id: 'e', title: '保養', start: new Date(2026, 10, 24, 10).getTime(), end: new Date(2026, 10, 24, 11).getTime() }]

const CASES: Case[] = [
  { what: '警報中心：Ctrl + A 全選不會確認警報', ...alarm, key: 'a', mod: 'ctrlKey' },
  { what: '警報中心：⌘ + S 儲存不會暫停警報', ...alarm, key: 's', mod: 'metaKey' },
  { what: '警報中心：Ctrl + E 不會升級警報', ...alarm, key: 'e', mod: 'ctrlKey' },
  { what: '穴位盤：Ctrl + 2 切換分頁不會標成不良', component: ChptTrayMap, value: {}, props: { rows: 2, cols: 3 }, at: '[role="grid"]', key: '2', mod: 'ctrlKey' },
  { what: '行程：Alt + → 下一頁不會搬到隔天', component: ChptScheduler, model: 'events', value: EVENTS, props: { now: new Date(2026, 10, 24, 9).getTime(), dayStart: 8, dayEnd: 18 }, at: '[data-id="e"]', key: 'ArrowRight', mod: 'altKey' },
  { what: '平準化排程：Alt + → 下一頁不會移動看板', component: ChptHeijunkaBox, value: null, props: { products: [{ id: 'A', demand: 1 }, { id: 'B', demand: 1 }], slots: ['08', '09', '10'] }, at: '[data-card]', key: 'ArrowRight', mod: 'altKey' },
  { what: '點檢表：Alt + ← 上一頁不會改掉結果', component: ChptChecklist, value: {}, props: { items: [{ id: 'a', label: '安全門' }] }, at: 'ol [role="radio"]', key: 'ArrowLeft', mod: 'altKey' },
  { what: '評分：Alt + → 下一頁不會加一星', component: ChptRate, value: 2, at: '[role="radiogroup"]', key: 'ArrowRight', mod: 'altKey' },
  { what: '分段按鈕：Alt + → 下一頁不會換選項', component: ChptSegmented, value: 1, props: { options }, at: '[role="radio"], [role="tab"], button', key: 'ArrowRight', mod: 'altKey' },
  { what: '數字輸入：Ctrl + Home 不會變成最小值', component: ChptInputNumber, value: 5, props: { min: 0, max: 10 }, at: 'input', key: 'Home', mod: 'ctrlKey' },
]

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
function open(component: Component, props: Record<string, unknown> = {}) {
  const w = mount({ render: () => h(component, props) }, { attachTo: document.body })
  mounted.push(w)
  return w
}
async function press(w: VueWrapper, at: string, init: KeyboardEventInit): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true })
  w.find(at).element.dispatchEvent(event)
  await nextTick()
  await nextTick()
  return event.defaultPrevented
}

describe('瀏覽器的快捷鍵不會改到資料', () => {
  it.each(CASES)('$what', async ({ component, model = 'modelValue', value, props = {}, at, key, mod }) => {
    const state = ref(value)
    const w = mount({ render: () => h(component, { ...props, [model]: state.value, [`onUpdate:${model}`]: (v: unknown) => (state.value = v) }) }, { attachTo: document.body })
    mounted.push(w)
    await nextTick()
    w.find<HTMLElement>(at).element.focus() // 按鍵只會從有焦點的送出來
    const before = JSON.stringify(state.value)
    expect(await press(w, at, { key, [mod]: true })).toBe(false)
    expect(JSON.stringify(state.value)).toBe(before)
    await press(w, at, { key })
    expect(JSON.stringify(state.value)).not.toBe(before)
  })

  it('數字輸入：Shift + Home／End 是選字，不會變成最小值、最大值', async () => {
    const onUpdate = vi.fn()
    const w = open(ChptInputNumber, { modelValue: 5, min: 0, max: 10, 'onUpdate:modelValue': onUpdate })
    for (const key of ['Home', 'End']) expect(await press(w, 'input', { key, shiftKey: true })).toBe(false)
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('表格調欄寬：Alt + ← 是上一頁，單獨按 ← 才縮小', async () => {
    const onResize = vi.fn()
    const w = open(ChptTable, { columns: [{ title: '料號', key: 'part', width: 120 }], data: [{ part: 'A' }], resizable: true, onColumnResize: onResize })
    expect(await press(w, '.col-resizer', { key: 'ArrowLeft', altKey: true })).toBe(false)
    expect(await press(w, '.col-resizer', { key: 'ArrowDown' })).toBe(false)
    expect(onResize).not.toHaveBeenCalled()
    expect(await press(w, '.col-resizer', { key: 'ArrowLeft' })).toBe(true)
    expect(onResize).toHaveBeenCalledWith({ key: 'part', width: 110 })
  })

  it('標籤設計：⌘ + ← 是上一頁，不會移動元素；Alt + ← 照樣微調', async () => {
    const doc = { width: 50, height: 30, elements: [{ id: 'x', type: 'text', x: 10, y: 10, w: 10, h: 5, text: 'A' }] }
    const onUpdate = vi.fn()
    const w = open(ChptLabelDesigner, { modelValue: doc, 'onUpdate:modelValue': onUpdate })
    const at = '[data-canvas], [role="application"]'
    await press(w, at, { key: 'a', ctrlKey: true })
    expect(await press(w, at, { key: 'ArrowLeft', metaKey: true })).toBe(false)
    expect(onUpdate).not.toHaveBeenCalled()
    expect(await press(w, at, { key: 'ArrowLeft', altKey: true })).toBe(true)
    expect(onUpdate).toHaveBeenCalled()
  })
})

describe('Alt + ↓ 打開清單，跟瀏覽器的下拉選單一樣；其他快捷鍵不會打開', () => {
  const OPEN: [string, Component, Record<string, unknown>, string][] = [
    ['ChptSelect', ChptSelect, { options, filterable: true, modelValue: null }, '[role="combobox"]'],
    ['ChptCascader', ChptCascader, { options, modelValue: null }, '[aria-haspopup]'],
    ['ChptTreeSelect', ChptTreeSelect, { data: [{ key: 1, label: '一' }], modelValue: null }, '[aria-haspopup]'],
    ['ChptDropdown', ChptDropdown, { label: '更多', items: [{ key: 'a', label: '甲' }] }, '[aria-haspopup]'],
    ['ChptAutocomplete', ChptAutocomplete, { options: ['甲', '乙'], modelValue: '' }, 'input'],
  ]
  it.each(OPEN)('%s', async (_, component, props, at) => {
    const w = open(component, props)
    const expanded = () => w.find('[aria-expanded]').attributes('aria-expanded')
    expect(await press(w, at, { key: 'ArrowDown', ctrlKey: true })).toBe(false)
    expect(expanded()).toBe('false')
    expect(await press(w, at, { key: 'ArrowDown', altKey: true })).toBe(true)
    await vi.waitFor(() => expect(expanded()).toBe('true'))
  })
})
