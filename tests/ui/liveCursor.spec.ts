import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, shallowRef, type Component } from 'vue'
import ChptAutocomplete from '@/components/library/ui/ChptAutocomplete.vue'
import ChptCascader from '@/components/library/ui/ChptCascader.vue'
import ChptCommandPalette from '@/components/library/ui/ChptCommandPalette.vue'
import ChptDropdown from '@/components/library/ui/ChptDropdown.vue'
import ChptFloatButton from '@/components/library/ui/ChptFloatButton.vue'
import ChptJsonViewer from '@/components/library/ui/ChptJsonViewer.vue'
import ChptLogViewer from '@/components/library/ui/ChptLogViewer.vue'
import ChptMasterDetail from '@/components/library/ui/ChptMasterDetail.vue'
import ChptMenu from '@/components/library/ui/ChptMenu.vue'
import ChptSegmented from '@/components/library/ui/ChptSegmented.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptTabs from '@/components/library/ui/ChptTabs.vue'
import ChptToolbar from '@/components/library/ui/ChptToolbar.vue'
import ChptTree from '@/components/library/ui/ChptTree.vue'
import ChptTreeSelect from '@/components/library/ui/ChptTreeSelect.vue'

/**
 * 用方向鍵停在某一項時資料更新了：還是停在那一項，按 Enter 選的就是它；它不見了就什麼都不選，
 * 方向鍵從原本的位置接著走（shared/useActiveItem.ts）。
 * 只記「停在第幾個」的話，前面多一筆，Enter 就選到別的
 */
type Row = Record<string, unknown>
interface Case {
  component: unknown
  make: (id: string) => Row
  props: (rows: Row[]) => Row
  slots?: Row
  /** 焦點先放在哪裡（預設第一個按得到的）；open 是按 Enter 打開 */
  from?: string
  open?: boolean
  /** 往下一個 */
  key?: string
  /** 送出的是哪一個；預設在內容裡找編號 */
  sent?: (payload: unknown[], ids: string[]) => string | undefined
  /** 移過去就選了，不用按 Enter */
  moves?: boolean
}
const option = (id: string) => ({ value: id, label: `項目 ${id}` })
const node = (id: string) => ({ key: id, label: `項目 ${id}` })
let log: string[] = []
const CASES: Record<string, Case> = {
  ChptSelect: { component: ChptSelect, make: option, props: (options) => ({ options, filterable: true }), open: true },
  'ChptSelect（virtual）': { component: ChptSelect, make: option, props: (options) => ({ options, filterable: true, virtual: true }), open: true },
  ChptAutocomplete: { component: ChptAutocomplete, make: option, props: (options) => ({ options, openOnFocus: true }) },
  ChptCommandPalette: { component: ChptCommandPalette, make: (id) => ({ id, label: `項目 ${id}` }), props: (commands) => ({ commands, modelValue: true }) },
  ChptTreeSelect: { component: ChptTreeSelect, make: node, props: (data) => ({ data }), open: true },
  ChptCascader: { component: ChptCascader, make: option, props: (options) => ({ options }), open: true },
  ChptDropdown: { component: ChptDropdown, make: node, props: (items) => ({ items, label: '動作' }), open: true },
  ChptToolbar: { component: ChptToolbar, make: node, props: (items) => ({ items, label: '工具列' }), key: 'ArrowRight' },
  ChptFloatButton: { component: ChptFloatButton, make: (id) => ({ ...node(id), icon: 'add' }), props: (items) => ({ items, label: '動作' }), open: true, key: 'ArrowUp' },
  ChptSegmented: { component: ChptSegmented, make: option, props: (options) => ({ options }), key: 'ArrowRight', moves: true },
  ChptTabs: { component: ChptTabs, make: node, props: (tabs) => ({ tabs }), key: 'ArrowRight', sent: ([index], ids) => ids[index as number] },
  ChptTree: { component: ChptTree, make: node, props: (data) => ({ data }) },
  ChptMasterDetail: {
    component: ChptMasterDetail,
    make: node,
    props: (items) => ({ items, itemKey: 'key', mode: 'stack' }),
    slots: { item: ({ item }: { item: Row }) => h('span', String(item.label)), detail: () => h('p', '明細') },
  },
  ChptLogViewer: { component: ChptLogViewer, make: (id) => ({ id, time: 0, level: 'info', message: `項目 ${id}` }), props: (entries) => ({ entries, defaultFollow: false, height: 300 }), from: '[role="listbox"]' },
  ChptJsonViewer: { component: ChptJsonViewer, make: (id) => ({ id }), props: (rows) => ({ data: Object.fromEntries(rows.map((r) => [r.id, 1])) }), from: '[role="treeitem"][tabindex="0"]' },
}

let wrapper: VueWrapper | undefined
beforeEach(() => {
  log = []
  // jsdom 沒有排版：工具列一整排都放得下、虛擬捲動看得到前面幾列
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(2000)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
  Element.prototype.scrollIntoView ??= () => {}
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
async function settle() {
  await flushPromises()
  for (let i = 0; i < 4; i++) await nextTick()
}
const ID = /K\d/
/** 清單、選單裡的一項；焦點停在整個外框上時不算停在哪一項 */
const ITEM = ['option', 'treeitem', 'menuitem', 'radio', 'tab', 'row'].map((role) => `[role="${role}"]`).join() + ', button, li, [data-row]'
/** 停在哪一個：焦點所在的，或輸入框用 aria-activedescendant 指著的；沒有停在任何一個是空字串 */
function at(): string {
  const el = document.activeElement
  const id = el?.getAttribute('aria-activedescendant')
  const row = id ? document.getElementById(id) : el
  if (!row?.matches(ITEM)) return ''
  return `${row.getAttribute('aria-label') ?? ''} ${row.textContent}`.match(ID)?.[0] ?? ''
}
async function press(key: string) {
  const el = document.activeElement as HTMLElement
  const free = el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  if (free && key === 'Enter' && el.tagName === 'BUTTON') el.click()
  await settle()
}

async function show(c: Case) {
  const rows = shallowRef(['K1', 'K2', 'K3', 'K4', 'K5'])
  const emits = (c.component as { emits: string[] | Record<string, unknown> }).emits
  const names = (Array.isArray(emits) ? emits : Object.keys(emits)).filter((e) => !/open|focus|blur|load|expand/.test(e))
  const on = Object.fromEntries(names.map((e) => [`on${e[0].toUpperCase()}${e.slice(1)}`, (...payload: unknown[]) => log.push(...[c.sent ? c.sent(payload, rows.value) : JSON.stringify(payload).match(ID)?.[0]].filter((id) => id !== undefined))]))
  wrapper = mount({ render: () => h(c.component as Component, { ...c.props(rows.value.map(c.make)), ...on }, c.slots) }, { attachTo: document.body })
  await settle()
  // 用鍵盤按 Tab 進來
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
  document.querySelector<HTMLElement>(c.from ?? 'input, [role="combobox"], [tabindex="0"], button')!.focus()
  if (c.open) await press('Enter')
  await settle()
  for (let i = 0; i < 6 && at() !== 'K3'; i++) await press(c.key ?? 'ArrowDown')
  expect(at()).toBe('K3')
  log = []
  const refresh = async (ids: string[]) => {
    rows.value = ids
    await settle()
  }
  return { refresh }
}

describe.each(Object.entries(CASES))('%s', (_, c) => {
  it.each<[string, string[]]>([
    ['重新載入、內容一樣', ['K1', 'K2', 'K3', 'K4', 'K5']],
    ['前面多了一個', ['K0', 'K1', 'K2', 'K3', 'K4', 'K5']],
    ['順序倒過來', ['K5', 'K4', 'K3', 'K2', 'K1']],
    ['前面的不見了', ['K3', 'K4', 'K5']],
  ])('%s：還是停在同一個，Enter 選的就是它', async (_title, ids) => {
    const { refresh } = await show(c)
    await refresh(ids)
    expect(at()).toBe('K3')
    expect(log).toEqual([])
    await press('Enter')
    expect([...new Set(log)]).toEqual(c.moves ? [] : ['K3'])
  })

  it('前面多了一個：方向鍵走到下一個，不會停在原地', async () => {
    const { refresh } = await show(c)
    await refresh(['K0', 'K1', 'K2', 'K3', 'K4', 'K5'])
    await press(c.key ?? 'ArrowDown')
    expect(at()).toBe('K4')
  })

  it('那一個不見了：Enter 什麼都不選', async () => {
    const { refresh } = await show(c)
    await refresh(['K1', 'K2', 'K4', 'K5'])
    expect(at()).toBe('')
    await press('Enter')
    expect(log).toEqual([])
  })

  it('那一個不見了：方向鍵從原本的位置接著走', async () => {
    const { refresh } = await show(c)
    await refresh(['K0', 'K1', 'K2', 'K4', 'K5'])
    await press(c.key ?? 'ArrowDown')
    expect(at()).toBe('K4')
  })
})

it('ChptMenu：焦點所在的那一項不見了，停在旁邊，再按 Tab 從這裡接著走', async () => {
  const items = shallowRef(['K1', 'K2', 'K3', 'K4'].map(node))
  wrapper = mount({ render: () => h(ChptMenu, { items: items.value } as never) }, { attachTo: document.body })
  await settle()
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
  ;[...document.querySelectorAll<HTMLElement>('nav button, nav a')].find((el) => el.textContent!.includes('K3'))!.focus()
  items.value = ['K1', 'K2', 'K4'].map(node)
  await settle()
  expect(document.activeElement!.textContent).toMatch(/K[24]/)
  expect(document.activeElement!.closest('nav')).not.toBeNull()
})
