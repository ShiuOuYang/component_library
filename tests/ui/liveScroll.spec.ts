import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, shallowRef, type Component } from 'vue'
import ChptLogViewer from '@/components/library/ui/ChptLogViewer.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptTable from '@/components/library/ui/ChptTable.vue'
import ChptVirtualList from '@/components/library/ui/ChptVirtualList.vue'

/**
 * 虛擬捲動的清單往下捲到一半，前面多了幾筆、少了幾筆：正在看的那幾列留在原位（shared/useRowAnchor.ts）。
 * 一般清單瀏覽器自己會做（overflow-anchor）；虛擬捲動的列是算出位置畫上去的，要自己補捲動位置
 */
interface Case {
  component: unknown
  height: number
  props: (ids: number[]) => Record<string, unknown>
  /** 捲動的那一層 */
  box: string
  slots?: Record<string, unknown>
  /** 先打開 */
  open?: boolean
}
const label = (id: number) => `項目 ${id}`
const CASES: Record<string, Case> = {
  ChptVirtualList: { component: ChptVirtualList, height: 32, props: (ids) => ({ items: ids.map((id) => ({ id, label: label(id) })), itemHeight: 32, height: '320px', keyField: 'id' }), box: '.chpt-virtual-list', slots: { default: ({ item }: { item: { label: string } }) => h('span', item.label) } },
  ChptLogViewer: { component: ChptLogViewer, height: 24, props: (ids) => ({ entries: ids.map((id) => ({ id, time: id * 1000, level: 'info', message: label(id) })), rowHeight: 24, height: 320, defaultFollow: false }), box: '[role="listbox"]' },
  ChptSelect: { component: ChptSelect, height: 32, props: (ids) => ({ options: ids.map((id) => ({ value: id, label: label(id) })), virtual: true, filterable: true }), box: '[role="listbox"]', open: true },
  ChptTable: { component: ChptTable, height: 32, props: (ids) => ({ data: ids.map((id) => ({ id, name: label(id) })), columns: [{ key: 'name', title: '名稱' }], rowKey: 'id', virtual: true, rowHeight: 32, height: '320px' }), box: '.overflow-y-auto' },
}
const NAMES = Object.keys(CASES)

let wrapper: VueWrapper | undefined
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(320)
})
afterEach(() => {
  wrapper?.unmount()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
async function settle() {
  await flushPromises()
  for (let i = 0; i < 4; i++) await nextTick()
}
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i)

async function show(name: string) {
  const c = CASES[name]
  const ids = shallowRef(range(0, 300))
  wrapper = mount({ render: () => h(c.component as Component, c.props(ids.value), c.slots) }, { attachTo: document.body })
  await settle()
  if (c.open) document.querySelector('[role="combobox"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  await settle()
  const box = document.querySelector<HTMLElement>(c.box)!
  const scroll = async (y: number) => {
    box.scrollTop = y
    box.dispatchEvent(new Event('scroll'))
    await settle()
  }
  const refresh = async (next: number[]) => {
    ids.value = next
    await settle()
  }
  const drawn = () => [...box.querySelectorAll('[role="option"], [role="listitem"], tbody tr')].map((el) => Number(el.textContent!.match(/項目 (\d+)/)?.[1] ?? -1)).filter((id) => id >= 0)
  return { box, scroll, refresh, drawn, h: c.height }
}

describe.each(NAMES)('%s：往下捲到一半', (name) => {
  it('前面多了、少了、換了順序：正在看的留在原位', async () => {
    const { box, scroll, refresh, drawn, h } = await show(name)
    await scroll(100 * h + 5)
    expect(drawn()).toContain(100)
    const y = () => box.scrollTop
    await refresh(range(0, 300))
    expect(y()).toBe(100 * h + 5)
    await refresh([-3, -2, -1, ...range(0, 300)].map((id) => (id < 0 ? 1000 - id : id)))
    expect(y()).toBe(103 * h + 5)
    expect(drawn()).toContain(100)
    await refresh(range(50, 300))
    expect(y()).toBe(50 * h + 5)
    expect(drawn()).toContain(100)
    await refresh([...range(80, 300), ...range(50, 80)])
    expect(y()).toBe(20 * h + 5)
    // 後面加的不用動
    await refresh([...range(80, 300), ...range(50, 80), 2000, 2001])
    expect(y()).toBe(20 * h + 5)
  })

  it('捲在最上面：照常看到新的', async () => {
    const { box, refresh, drawn } = await show(name)
    await refresh([1000, ...range(0, 300)])
    expect(box.scrollTop).toBe(0)
    expect(drawn()[0]).toBe(1000)
  })
})
