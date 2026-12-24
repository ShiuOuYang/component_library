import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import ChptAutocomplete from '@/components/library/ui/ChptAutocomplete.vue'
import ChptColorPicker from '@/components/library/ui/ChptColorPicker.vue'
import ChptCommandPalette from '@/components/library/ui/ChptCommandPalette.vue'
import ChptConfirmHost from '@/components/library/ui/ChptConfirmHost.vue'
import ChptCronInput from '@/components/library/ui/ChptCronInput.vue'
import ChptDurationInput from '@/components/library/ui/ChptDurationInput.vue'
import ChptEditableText from '@/components/library/ui/ChptEditableText.vue'
import ChptFishbone from '@/components/library/ui/ChptFishbone.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import ChptInputTag from '@/components/library/ui/ChptInputTag.vue'
import ChptKeyValueEditor from '@/components/library/ui/ChptKeyValueEditor.vue'
import ChptMaskedInput from '@/components/library/ui/ChptMaskedInput.vue'
import ChptMentionInput from '@/components/library/ui/ChptMentionInput.vue'
import ChptOrgChart from '@/components/library/ui/ChptOrgChart.vue'
import ChptPagination from '@/components/library/ui/ChptPagination.vue'
import ChptPinInput from '@/components/library/ui/ChptPinInput.vue'
import ChptSearchInput from '@/components/library/ui/ChptSearchInput.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptTable from '@/components/library/ui/ChptTable.vue'
import ChptTextarea from '@/components/library/ui/ChptTextarea.vue'
import ChptTimePicker from '@/components/library/ui/ChptTimePicker.vue'
import ChptTreeSelect from '@/components/library/ui/ChptTreeSelect.vue'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'
import { useConfirm } from '@/components/library/shared/useConfirm'
import { CHART_SAMPLES } from '../charts/samples'
import { commit, compose, imeKey, type } from '../shared/ime'

type Field = HTMLInputElement | HTMLTextAreaElement
interface Case {
  component: Component
  props?: Record<string, unknown>
  /** 打開到看得到輸入框 */
  open?: (w: VueWrapper) => unknown
  field?: string
}

const TREE = [{ key: 'a', label: 'A 線', children: [{ key: 'a1', label: 'A1' }] }]
const ORG = { id: 'r', label: 'A 廠', children: [{ id: 'a', label: 'A 課' }] }
const TABLE = { data: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }], columns: [{ key: 'name', title: '名稱', editable: true }], rowKey: 'id' }
const chart = (name: string): Case => {
  const s = CHART_SAMPLES.find((c) => c.name === name)!
  return { component: s.component as Component, props: { ...s.props, searchable: true }, field: 'input[type="search"]' }
}

const CASES: Record<string, Case> = {
  ChptInput: { component: ChptInput, props: { modelValue: 'A', clearable: true } },
  ChptTextarea: { component: ChptTextarea, props: { modelValue: 'A' } },
  ChptSearchInput: { component: ChptSearchInput, props: { modelValue: 'A', recentKey: 'typing' } },
  ChptAutocomplete: { component: ChptAutocomplete, props: { modelValue: 'A', options: ['A1', 'A2'], clearable: true } },
  'ChptSelect（搜尋）': { component: ChptSelect, props: { modelValue: ['A1'], multiple: true, filterable: true, options: ['A1', 'A2'] }, open: (w) => w.find('input').trigger('click') },
  ChptInputTag: { component: ChptInputTag, props: { modelValue: ['A'] } },
  ChptInputNumber: { component: ChptInputNumber, props: { modelValue: 5 } },
  ChptDurationInput: { component: ChptDurationInput, props: { modelValue: 60 } },
  ChptTimePicker: { component: ChptTimePicker, props: { modelValue: '08:30' } },
  ChptMentionInput: { component: ChptMentionInput, props: { modelValue: '請 @', triggers: [{ char: '@', options: [{ id: 'u1', label: 'A' }, { id: 'u2', label: 'B' }] }] } },
  'ChptKeyValueEditor（名稱）': { component: ChptKeyValueEditor, props: { modelValue: [{ key: '', value: '' }, { key: 'B', value: '2' }] }, field: '[data-kv-key]' },
  'ChptKeyValueEditor（值）': { component: ChptKeyValueEditor, props: { modelValue: [{ key: 'A', value: '1' }, { key: 'B', value: '2' }] }, field: '[data-kv-value]' },
  ChptCronInput: { component: ChptCronInput, props: { modelValue: '0 8 * * *' }, field: 'input[type="text"]' },
  ChptEditableText: { component: ChptEditableText, props: { modelValue: 'A' }, open: (w) => w.find('[data-editable-display]').trigger('click') },
  ChptColorPicker: { component: ChptColorPicker, props: { modelValue: '#3b82f6', label: '色' }, open: (w) => w.find('button').trigger('click'), field: 'input[type="text"]' },
  ChptTreeSelect: { component: ChptTreeSelect, props: { data: TREE, filterable: true, label: '線' }, open: (w) => w.find('[aria-haspopup]').trigger('click'), field: 'input[type="search"]' },
  ChptOrgChart: { component: ChptOrgChart, props: { data: ORG }, field: '[data-search]' },
  ChptFishbone: {
    component: ChptFishbone,
    props: { editable: true, modelValue: { problem: 'A', categories: [{ id: 'c', label: '人', causes: [{ id: 'x', text: 'A' }] }] } },
    open: (w) => w.find('[data-cause="x"]').trigger('dblclick'),
    field: '[data-editor]',
  },
  ChptCommandPalette: { component: ChptCommandPalette, props: { modelValue: true, commands: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] }, field: 'input[role="combobox"]' },
  ChptConfirmHost: { component: ChptConfirmHost, open: () => void useConfirm().confirm({ title: '刪除', requireText: 'A' }), field: '[role="alertdialog"] input' },
  'ChptTable（搜尋）': { component: ChptTable, props: TABLE },
  'ChptTable（儲存格）': { component: ChptTable, props: TABLE, open: (w) => w.find('[data-edit-cell]').trigger('dblclick'), field: '[data-cell-editor]' },
  'ChptExcelEditor（公式列）': { component: ChptExcelEditor, props: { rowCount: 3, colCount: 3 }, field: 'input.formula-input' },
  'ChptExcelEditor（儲存格）': { component: ChptExcelEditor, props: { rowCount: 3, colCount: 3 }, open: (w) => w.find('td[data-rc]').trigger('dblclick'), field: 'input.cell-editor' },
  'ChptExcelEditor（工作表名稱）': { component: ChptExcelEditor, props: { rowCount: 3, colCount: 3 }, open: (w) => w.find('.sheet-tab').trigger('dblclick'), field: 'input.sheet-rename-input' },
  ...Object.fromEntries(['AbcXyzChart', 'CapabilitySummaryChart', 'CirclePackChart', 'IcicleChart', 'NetworkGraph', 'SunburstChart', 'TreemapChart'].map((n) => [`${n}（搜尋）`, chart(n)])),
}

let w: VueWrapper | null = null
async function open(name: string): Promise<Field> {
  const c = CASES[name]
  const sync = Object.fromEntries(['modelValue'].map((k) => [`onUpdate:${k}`, (v: unknown) => w!.setProps({ [k]: v })]))
  w = mount(c.component, { props: { ...c.props, ...(c.props && 'modelValue' in c.props ? sync : {}) } as never, attachTo: document.body })
  await flushPromises()
  await c.open?.(w)
  await flushPromises()
  const el = document.querySelector<Field>(c.field ?? 'input, textarea')
  expect(el, `${name} 的輸入框`).toBeTruthy()
  el!.focus()
  return el!
}
/** 瀏覽器自己的事件，VTU 也會記下來 */
const NATIVE = /^(key|input$|composition|focus|blur|mouse|pointer|select$|cancel$)/
const events = () => Object.entries(w!.emitted()).filter(([n]) => !NATIVE.test(n)).map(([n, list]) => `${n} ×${list.length}`)

afterEach(async () => {
  const { queue } = useConfirm()
  while (queue.length) queue.splice(0, 1)[0].resolve(false)
  w?.unmount()
  w = null
  vi.restoreAllMocks()
  localStorage.clear()
  document.body.innerHTML = ''
  await flushPromises()
})
beforeAll(() => localStorage.clear())

describe('輸入法選字時的按鍵不是操作', () => {
  it.each(Object.keys(CASES))('%s', async (name) => {
    const el = await open(name)
    await type(el, 'A')
    await compose(el, 'ㄋ', 'ㄋㄧ', 'ㄋㄧˇ')
    const typed = el.value
    const look = document.body.innerHTML
    const sent = events()
    const done: string[] = []
    const check = (key: string) => {
      const what = [events().join() !== sent.join() && '送出事件', !el.isConnected && '輸入框不見', el.value !== typed && '字變了', document.activeElement !== el && '焦點離開', document.body.innerHTML !== look && '畫面變了'].filter(Boolean)
      if (what.length) done.push(`${key}：${what.join('、')}`)
    }
    for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'PageDown', 'Backspace', 'Tab', 'Enter', 'Escape']) {
      await imeKey(el, key)
      check(key)
    }
    // Safari：已經結束組字，才送確認用的 Enter
    for (const key of ['Enter', 'Escape']) {
      await imeKey(el, key, true)
      check(`Safari ${key}`)
    }
    expect(done).toEqual([])
  })

  it('ChptMaskedInput：確認選字的 Enter 不送出 enter', async () => {
    w = mount(ChptMaskedInput, { props: { mask: 'AA-##', modelValue: 'AB' }, attachTo: document.body })
    const el = w.find('input').element
    await imeKey(el, 'Enter')
    await imeKey(el, 'Enter', true)
    expect(w.emitted('enter')).toBeUndefined()
    await w.find('input').trigger('keydown', { key: 'Enter' })
    expect(w.emitted('enter')).toHaveLength(1)
  })
})

describe('選好字才送出', () => {
  const typed = (list: unknown[][] | undefined) => (list ?? []).map((a) => a[0])

  it.each(['ChptInput', 'ChptTextarea', 'ChptSearchInput', 'ChptAutocomplete'])('%s：注音不送出去，選好字送一次；取消選字不送', async (name) => {
    const el = await open(name)
    await compose(el, 'ㄋ', 'ㄋㄧ', 'ㄋㄧˇ')
    expect(typed(w!.emitted('update:modelValue'))).toEqual([])
    await commit(el, '你')
    expect(typed(w!.emitted('update:modelValue'))).toEqual(['A你'])
    await compose(el, 'ㄏ')
    await commit(el, '')
    expect(typed(w!.emitted('update:modelValue'))).toEqual(['A你'])
    expect(el.value).toBe('A你')
  })

  it('ChptSearchInput：不拿注音去搜尋', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const search = vi.fn()
    w = mount(ChptSearchInput, { props: { modelValue: '', debounce: 200, onSearch: search }, attachTo: document.body })
    const el = w.find('input').element
    el.focus()
    for (const step of ['ㄋ', 'ㄋㄧ', 'ㄋㄧˇ']) {
      await compose(el, step)
      vi.advanceTimersByTime(300)
    }
    expect(search).not.toHaveBeenCalled()
    await commit(el, '你')
    vi.advanceTimersByTime(300)
    expect(search.mock.calls).toEqual([['你']])
    vi.useRealTimers()
  })

  it('ChptKeyValueEditor、ChptSelect：同上', async () => {
    const kv = await open('ChptKeyValueEditor（值）')
    await compose(kv, 'ㄋ', 'ㄋㄧ')
    expect(w!.emitted('update:modelValue')).toBeUndefined()
    await commit(kv, '你')
    expect(typed(w!.emitted('update:modelValue'))).toEqual([[{ key: 'A', value: '1你' }, { key: 'B', value: '2' }]])
    w!.unmount()
    const el = await open('ChptSelect（搜尋）')
    await compose(el, 'ㄋ', 'ㄋㄧ')
    expect(w!.findAll('[role="option"]')).toHaveLength(2)
  })
})

it('ChptTable：確認選字的那一下 Enter 不搜尋，再按一次才搜尋', async () => {
  const el = await open('ChptTable（搜尋）')
  await compose(el, 'ㄋ', 'ㄋㄧ')
  await imeKey(el, 'Enter')
  await commit(el, '你')
  // 選好字才放開按鍵：這時已經不是組字中
  el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
  expect(w!.emitted('search')).toBeUndefined()
  await w!.find('input').trigger('keydown', { key: 'Enter' })
  expect(w!.emitted('search')).toEqual([['你']])
})

describe('打到一半畫面更新，字還在', () => {
  it('ChptPagination：跳頁', async () => {
    w = mount(ChptPagination, { props: { variant: 'compact', currentPage: 1, totalItems: 200, itemsPerPage: 10 }, attachTo: document.body })
    const el = w.find('input').element
    el.focus()
    el.value = '1'
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: '1' }))
    await w.setProps({ totalItems: 210 })
    expect(el.value).toBe('1')
    expect(document.activeElement).toBe(el)
  })

  it('組字中也一樣', async () => {
    const el = await open('ChptInput')
    await compose(el, 'ㄋ', 'ㄋㄧ')
    await w!.setProps({ label: '名稱', size: 'lg' } as never)
    expect(el.value).toBe('Aㄋㄧ')
    await commit(el, '你')
    expect(el.value).toBe('A你')
  })
})

describe('Android 的英文鍵盤（打英文也算組字）', () => {
  it('ChptMentionInput：打 @ 之後邊打邊找；注音照樣等選好字', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36')
    w = mount(ChptMentionInput, { props: { modelValue: '@', triggers: [{ char: '@', options: [{ id: 'u1', label: 'Amy' }, { id: 'u2', label: 'Bob' }] }] }, attachTo: document.body })
    const el = w.find('textarea').element
    const options = () => w!.findAll('[role="option"]').map((o) => o.text())
    await compose(el, 'b')
    expect(options()).toEqual([expect.stringContaining('Bob')])
    await compose(el, 'bo')
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual(['@bo'])
    const sent = w.emitted('update:modelValue')!.length
    await compose(el, 'ㄅ')
    expect(w.emitted('update:modelValue')).toHaveLength(sent)
  })
})

describe('沒綁 v-model 也打得進去', () => {
  const pass = async (component: Component, props: Record<string, unknown> = {}) => {
    w = mount(component, { props: props as never, attachTo: document.body })
    const el = w.find<HTMLInputElement>('input, textarea').element
    await type(el, '12')
    el.dispatchEvent(new Event('change', { bubbles: true }))
    el.blur()
    w.vm.$forceUpdate()
    await flushPromises()
    return el
  }
  it.each([
    ['ChptInput', ChptInput],
    ['ChptTextarea', ChptTextarea],
    ['ChptSearchInput', ChptSearchInput],
    ['ChptAutocomplete', ChptAutocomplete],
    ['ChptInputNumber', ChptInputNumber],
  ] as [string, Component][])('%s：離開、重畫之後還在，照樣通知', async (_, component) => {
    const el = await pass(component)
    expect(el.value).toBe('12')
    expect(w!.emitted('update:modelValue')!.at(-1)).toEqual([component === ChptInputNumber ? 12 : '12'])
  })

  it('ChptInput：清除鈕、字數都跟著打的字', async () => {
    const el = await pass(ChptInput, { clearable: true, showCount: true, maxlength: 10 })
    expect(w!.find('[data-count]').text()).toContain('2 / 10')
    await w!.find('[data-clear]').trigger('click')
    expect(el.value).toBe('')
    expect(w!.find('[data-count]').text()).toContain('0 / 10')
    expect(w!.find('[data-clear]').exists()).toBe(false)
  })

  it('ChptPinInput 一格一格填；ChptInputTag 加得進去、刪得掉', async () => {
    w = mount(ChptPinInput, { props: { length: 4 }, attachTo: document.body })
    const cells = w.findAll('input').map((i) => i.element)
    for (const [i, ch] of ['1', '2', '3', '4'].entries()) await type(cells[i], ch)
    expect(cells.map((c) => c.value).join('')).toBe('1234')
    expect(w.emitted('complete')).toEqual([['1234']])
    w.unmount()
    w = mount(ChptInputTag, { attachTo: document.body })
    for (const tag of ['甲', '乙']) {
      await type(w.find('input').element, tag)
      await w.find('input').trigger('keydown', { key: 'Enter' })
    }
    expect(w.findAll('li').map((li) => li.text())).toEqual([expect.stringContaining('甲'), expect.stringContaining('乙')])
    await w.find('li button').trigger('click')
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual([['乙']])
  })

  it('有綁就聽外面的：外面不收，畫面就改回去', async () => {
    w = mount(ChptInput, { props: { modelValue: '1', 'onUpdate:modelValue': (v: string) => void w!.setProps({ modelValue: v.replace(/\D/g, '') }) } as never, attachTo: document.body })
    const el = w.find('input').element
    await type(el, 'a')
    w.vm.$forceUpdate()
    await flushPromises()
    expect(el.value).toBe('1')
    await type(el, '2')
    expect(el.value).toBe('12')
  })
})
