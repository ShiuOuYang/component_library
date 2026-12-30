import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, ref, type Component } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import * as lib from '@/components/library'

/**
 * Esc 一次只關一層：對話框裡的控制項（展開的選單、編輯中的格子、拿起來的卡片）先用掉，
 * 沒有東西可收了才關對話框。用真的控制項放進真的對話框，避免只有單元各自正確。
 */

const wrappers: VueWrapper[] = []
afterEach(() => {
  wrappers.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

const L = lib as unknown as Record<string, Component>
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)
const settle = async () => {
  await vi.dynamicImportSettled()
  for (let i = 0; i < 3; i++) await flushPromises()
}
async function press(key: string, el: Element = document.activeElement ?? document.body): Promise<KeyboardEvent> {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  el.dispatchEvent(e)
  await settle()
  return e
}
async function click(sel: string): Promise<void> {
  const el = $(sel)!
  el.focus()
  el.click()
  await settle()
}
async function type(sel: string, text: string): Promise<void> {
  const el = $<HTMLInputElement>(sel)!
  el.focus()
  el.value = text
  el.setSelectionRange?.(text.length, text.length)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}
async function focusAnd(sel: string, key: string): Promise<void> {
  $(sel)!.focus()
  await press(key)
}
const shown = (sel: string) => {
  const el = $(sel)
  return !!el && el.style.display !== 'none'
}

interface Case {
  name: string
  props?: Record<string, unknown>
  slots?: Record<string, unknown>
  /** 打開選單／開始編輯 */
  start: () => Promise<unknown>
  /** 選單開著／編輯中 */
  active: () => boolean
  /** 關掉對話框之前，還有一下 Esc 是控制項自己要用的 */
  then?: () => boolean
}

const OPTIONS = [{ value: 'l1', label: 'Line 1' }, { value: 'l2', label: 'Line 2' }]
const TREE = [{ key: 'fab', label: 'FAB', value: 'fab', children: [{ key: 'l1', label: 'Line 1', value: 'l1' }] }]
const MENU = [{ key: 'edit', label: '編輯' }, { key: 'copy', label: '複製' }]
const COLUMNS = [{ key: 'wo', title: '工單' }, { key: 'qty', title: '數量', editable: true }]
const ROWS = [{ id: 1, wo: 'WO-1', qty: 5 }, { id: 2, wo: 'WO-2', qty: 8 }]
const expanded = (sel: string) => () => $(sel)?.getAttribute('aria-expanded') === 'true'

const CASES: Case[] = [
  // 選單、面板
  { name: 'ChptSelect', props: { label: '線別', options: OPTIONS, clearable: true }, start: () => focusAnd('[role=combobox]', 'ArrowDown'), active: expanded('[role=combobox]') },
  { name: 'ChptTreeSelect', props: { label: '線別', data: TREE }, start: () => click('[aria-haspopup=dialog]'), active: expanded('[aria-haspopup=dialog]') },
  { name: 'ChptCascader', props: { label: '線別', options: TREE }, start: () => click('[aria-haspopup]'), active: expanded('[aria-haspopup]') },
  { name: 'ChptAutocomplete', props: { label: '線別', options: OPTIONS }, start: () => type('[role=combobox]', 'Line'), active: expanded('[role=combobox]') },
  { name: 'ChptDatePicker', props: { label: '日期' }, start: () => click('input.dp__input'), active: () => !!$('.dp__menu') },
  { name: 'ChptTimePicker', props: { label: '時間' }, start: () => click('button[aria-haspopup=dialog]'), active: expanded('button[aria-haspopup=dialog]') },
  { name: 'ChptTimeRangePicker', props: { label: '時段' }, start: () => click('button[aria-haspopup=dialog]'), active: expanded('button[aria-haspopup=dialog]') },
  { name: 'ChptColorPicker', props: { label: '顏色' }, start: () => click('[aria-haspopup=dialog]'), active: expanded('[aria-haspopup=dialog]') },
  { name: 'ChptDropdown', props: { label: '更多', items: MENU }, start: () => click('[aria-haspopup=menu]'), active: expanded('[aria-haspopup=menu]') },
  {
    name: 'ChptPopover',
    props: { title: '說明' },
    slots: { default: () => h('button', { type: 'button', class: 'pop' }, '說明'), content: () => h('button', { type: 'button' }, '內容') },
    start: () => click('.pop'),
    active: expanded('.pop'),
  },
  { name: 'ChptExportMenu', props: { columns: COLUMNS, rows: ROWS }, start: () => click('[data-export-trigger]'), active: () => !!$('[data-export-form]') },
  { name: 'ChptFloatButton', props: { label: '更多', items: MENU, contained: true }, start: () => click('[data-float-trigger]'), active: expanded('[data-float-trigger]') },
  {
    name: 'ChptContextMenu',
    props: { items: MENU },
    slots: { default: () => h('button', { type: 'button', class: 'row' }, 'WO-1') },
    start: async () => {
      $('.row')!.focus()
      $('.row')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
      await settle()
    },
    active: () => !!$('[role=menu]'),
  },
  { name: 'ChptMentionInput', props: { label: '備註', triggers: [{ char: '@', options: [{ value: 'u1', label: '王小明' }] }] }, start: () => type('textarea', '@'), active: () => shown('[role=listbox]') },
  {
    name: 'ChptTooltip',
    props: { content: '這一站的說明' },
    slots: { default: () => h('button', { type: 'button', class: 'tip' }, '?') },
    start: async () => {
      $('.tip')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      $('.tip')!.focus()
      await settle()
    },
    active: () => !!$('[role=tooltip]'),
  },
  // 輸入到一半
  { name: 'ChptSearchInput', props: { label: '搜尋' }, start: () => type('[data-search-field]', 'abc'), active: () => !!$<HTMLInputElement>('[data-search-field]')?.value },
  { name: 'ChptInputNumber', props: { label: '數量', modelValue: 5 }, start: () => type('input', '40'), active: () => $<HTMLInputElement>('input')?.value === '40' },
  { name: 'ChptDurationInput', props: { label: '時長', modelValue: 600 }, start: () => type('input', 'abc'), active: () => $<HTMLInputElement>('input')?.value === 'abc' },
  { name: 'ChptEditableText', props: { label: '名稱', modelValue: '一號線' }, start: () => click('[data-editable-display]'), active: () => shown('[data-editable-field]') },
  { name: 'ChptNumpad', props: { label: '數量', modelValue: 4 }, start: () => focusAnd('[role=group][aria-label="數量"]', '9'), active: () => $('output')?.textContent?.trim() === '9' },
  { name: 'ChptInputTag', props: { label: '標籤', modelValue: ['A', 'B'] }, start: () => focusAnd('[data-host] input', 'Backspace'), active: () => !!$('li.ring-2') },
  { name: 'ChptTable', props: { columns: COLUMNS, data: ROWS }, start: () => focusAnd('button.cell-edit-trigger', 'Enter'), active: () => !!$('[data-cell-editor]') },
  {
    name: 'ChptExcelEditor',
    props: { rowCount: 4, colCount: 3 },
    start: () => focusAnd('[data-host] .excel-grid', '7'),
    active: () => !!$('input.cell-editor'),
    // Tab 在表格裡是移到旁邊那格：先按 Esc，下一個 Tab 才走得到對話框下面的按鈕
    then: () => !!$('.excel-leave'),
  },
  // 用鍵盤拿起來、還沒放下
  { name: 'ChptSortableList', props: { modelValue: [{ id: 'a', label: '甲' }, { id: 'b', label: '乙' }] }, start: () => focusAnd('[data-grip]', ' '), active: () => !!$('[data-grip][aria-pressed=true]') },
  {
    name: 'ChptKanban',
    props: { modelValue: [{ id: 'A', title: '更換吸嘴', status: 'todo' }], columns: [{ id: 'todo', title: '待處理' }, { id: 'done', title: '結案' }], columnField: 'status' },
    start: () => focusAnd('[data-card-key]', ' '),
    active: () => !!$('[data-card-key].is-moving'),
  },
]

const HOSTS: { name: string; props: Record<string, unknown> }[] = [
  { name: 'ChptModal', props: { title: '編輯' } },
  { name: 'ChptDrawer', props: { title: '編輯' } },
]

async function open(host: (typeof HOSTS)[number], c: Case) {
  const isOpen = ref(true)
  const model = ref<unknown>(c.props?.modelValue)
  const w = mount(
    {
      render: () =>
        h(
          L[host.name],
          { ...host.props, modelValue: isOpen.value, 'onUpdate:modelValue': (v: boolean) => (isOpen.value = v) },
          { default: () => h('div', { 'data-host': '' }, [h(L[c.name], { ...c.props, modelValue: model.value, 'onUpdate:modelValue': (v: unknown) => (model.value = v) }, c.slots)]) }
        ),
    },
    { attachTo: document.body }
  )
  wrappers.push(w)
  await settle()
  return isOpen
}

describe.each(HOSTS)('$name 裡的控制項：Esc 一次只關一層', (host) => {
  it.each(CASES)('$name', async (c) => {
    const isOpen = await open(host, c)
    await c.start()
    expect(c.active(), '控制項打開了').toBe(true)

    await press('Escape')
    expect(c.active(), '第一次：收掉控制項').toBe(false)
    expect(isOpen.value, '第一次：對話框還開著').toBe(true)

    if (c.then) {
      expect(c.then(), '還沒按').toBe(false)
      await press('Escape')
      expect([c.then(), isOpen.value], '控制項自己要用的').toEqual([true, true])
    }
    await press('Escape')
    expect(isOpen.value, '最後一次：關掉對話框').toBe(false)
  })
})

/** 其餘可以聚焦的控制項：平常沒有東西可收 */
const PLAIN: [string, Record<string, unknown>][] = [
  ['ChptInput', { label: '名稱' }],
  ['ChptTextarea', { label: '備註' }],
  ['ChptMaskedInput', { label: '序號', mask: '##-##' }],
  ['ChptPinInput', { label: 'PIN' }],
  ['ChptUnitInput', { label: '長度', units: [{ value: 'mm', label: 'mm', factor: 1 }, { value: 'cm', label: 'cm', factor: 10 }] }],
  ['ChptScanInput', { label: '掃描' }],
  ['ChptNumberRange', { label: '範圍' }],
  ['ChptSlider', { label: '音量', modelValue: 5 }],
  ['ChptRate', { label: '評分', modelValue: 3 }],
  ['ChptSwitch', { label: '啟用' }],
  ['ChptCheckbox', { items: OPTIONS }],
  ['ChptRadio', { items: OPTIONS }],
  ['ChptSegmented', { label: '檢視', options: OPTIONS, modelValue: 'l1' }],
  ['ChptTabs', { tabs: MENU, modelValue: 0 }],
  ['ChptTree', { data: TREE }],
  ['ChptCalendar', {}],
  ['ChptPeriodPicker', { label: '期間' }],
  ['ChptPagination', { total: 100, pageSize: 10, currentPage: 2 }],
  ['ChptImageCompare', { before: 'a.png', after: 'b.png' }],
  ['ChptTransfer', { data: MENU }],
  ['ChptRichTextEditor', { label: '說明' }],
  ['ChptJsonViewer', { data: { a: { b: 1 } } }],
  ['ChptOrgChart', { data: { id: 'a', label: '甲', children: [{ id: 'b', label: '乙' }] } }],
  ['ChptSplitter', {}],
  ['ChptSplitButton', { label: '儲存', items: MENU }],
  ['ChptTimeScrubber', { start: 0, end: 100_000, modelValue: 10_000 }],
  ['ChptVirtualList', { items: MENU, itemHeight: 20, height: '100px' }],
  ['ChptList', { items: MENU }],
  ['ChptCronInput', { modelValue: '0 8 * * *' }],
  ['ChptKeyValueEditor', { modelValue: [{ key: 'a', value: '1' }] }],
  ['ChptLogViewer', { entries: [{ id: 1, time: 0, level: 'info', message: 'ok' }] }],
  ['ChptColumnSettings', { columns: COLUMNS }],
]
/** Excel 公式列：Esc 放棄輸入、焦點回到格線，一定有事可做（不會卡住：下一次 Esc 就在格線上） */
const ALWAYS_USES = '.formula-input'
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]'

describe('沒有東西可收時，Esc 一路傳到外層', () => {
  it.each([...CASES.map((c) => [c.name, c.props ?? {}, c.slots] as const), ...PLAIN.map(([n, p]) => [n, p, undefined] as const)])('%s', async (name, props, slots) => {
    const w = mount({ render: () => h('div', { 'data-host': '' }, [h(L[name], props, slots)]) }, { attachTo: document.body })
    wrappers.push(w)
    await settle()
    const targets = [...document.querySelectorAll<HTMLElement>('[data-host] *')].filter((el) => el.matches(FOCUSABLE) && !el.matches(ALWAYS_USES))
    expect(targets.length, '有可以聚焦的東西').toBeGreaterThan(0)
    const probe = vi.fn()
    document.addEventListener('keydown', probe)
    const blocked: string[] = []
    for (const el of targets) {
      probe.mockClear()
      const e = await press('Escape', el)
      if (e.defaultPrevented || !probe.mock.calls.length) blocked.push(el.outerHTML.slice(0, 120))
    }
    document.removeEventListener('keydown', probe)
    expect(blocked).toEqual([])
  })
})
