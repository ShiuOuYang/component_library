import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, reactive, type Component } from 'vue'
import ChptAvatarGroup from '@/components/library/ui/ChptAvatarGroup.vue'
import ChptDescriptions from '@/components/library/ui/ChptDescriptions.vue'
import ChptFileList from '@/components/library/ui/ChptFileList.vue'
import ChptFixedTable from '@/components/library/ui/ChptFixedTable.vue'
import ChptFormList from '@/components/library/ui/ChptFormList.vue'
import ChptImageViewer from '@/components/library/ui/ChptImageViewer.vue'
import ChptList from '@/components/library/ui/ChptList.vue'
import ChptTable from '@/components/library/ui/ChptTable.vue'
import ChptTagList from '@/components/library/ui/ChptTagList.vue'
import ChptTimeScrubber from '@/components/library/ui/ChptTimeScrubber.vue'
import ChptTimeline from '@/components/library/ui/ChptTimeline.vue'
import ChptToolbar from '@/components/library/ui/ChptToolbar.vue'

/**
 * 資料更新時，每一列還是同一個元素：前面多一筆、倒過來排、少一筆、內容變了都是（shared/useRowKeys.ts）。
 * 用索引當 key 的話，元素會換成別筆的：打到一半的字、焦點、圖片、動畫都跑到別列去。
 */
type Item = Record<string, unknown>
interface Case {
  component: unknown
  /** 沒有給 key、id 的資料 */
  items: Item[]
  /** 多出來的一筆 */
  extra: Item
  /** 內容變了的樣子 */
  change: Item
  props: (items: Item[]) => Item
  /** 每一筆的元素，照畫面上的順序 */
  rows: string
  /** 用什麼認出是哪一筆；寫在屬性上的要給 mark */
  text: (item: Item) => string
  mark?: (el: Element) => string | null | undefined
  slots?: Record<string, (scope: { item: Item }) => unknown>
}
const T = new Date(2026, 2, 12, 8).getTime()
const lots = [{ lot: 'L1', qty: 10 }, { lot: 'L2', qty: 20 }, { lot: 'L3', qty: 30 }]
const CASES: Record<string, Case> = {
  ChptFileList: {
    component: ChptFileList,
    items: [{ name: 'a.jpg', size: 10 }, { name: 'b.pdf', size: 20 }, { name: 'c.xlsx', size: 30 }],
    extra: { name: 'd.txt' },
    change: { size: 99 },
    props: (items) => ({ items }),
    rows: '[data-file-item]',
    text: (item) => String(item.name),
  },
  ChptTagList: {
    component: ChptTagList,
    items: [{ label: '急件' }, { label: '重工' }, { label: '樣品' }],
    extra: { label: '客訴' },
    change: { variant: 'danger' },
    props: (items) => ({ items }),
    rows: '[data-tag-item]',
    text: (item) => String(item.label),
  },
  ChptAvatarGroup: {
    component: ChptAvatarGroup,
    items: [{ name: 'Amy' }, { name: 'Bob' }, { name: 'Cat' }],
    extra: { name: 'Dan' },
    change: { variant: 'info' },
    props: (items) => ({ items, max: 9 }),
    rows: '[data-avatar-item]',
    text: (item) => String(item.name)[0],
    mark: (el) => el.textContent?.trim()[0],
  },
  ChptDescriptions: {
    component: ChptDescriptions,
    items: [{ label: '工單', value: 'WO-1' }, { label: '客戶', value: '台灣精密' }, { label: '數量', value: 5 }],
    extra: { label: '交期', value: '3/20' },
    change: { value: '改了' },
    props: (items) => ({ items }),
    rows: '.chpt-descriptions__item',
    text: (item) => String(item.label),
  },
  ChptTimeline: {
    component: ChptTimeline,
    items: [{ title: '開機', time: '08:00' }, { title: '警報', time: '10:12' }, { title: '保養', time: '14:30' }],
    extra: { title: '換線', time: '15:00' },
    change: { content: '已處理' },
    props: (items) => ({ items }),
    rows: 'ol > li',
    text: (item) => String(item.title),
  },
  ChptFormList: {
    component: ChptFormList,
    items: lots,
    extra: { lot: 'L4', qty: 40 },
    change: { qty: 99 },
    props: (modelValue) => ({ modelValue }),
    rows: 'ol > li',
    text: (item) => String(item.lot),
    slots: { default: ({ item }) => h('span', String(item.lot)) },
  },
  ChptList: {
    component: ChptList,
    items: lots,
    extra: { lot: 'L4', qty: 40 },
    change: { qty: 99 },
    props: (items) => ({ items }),
    rows: '[role="listitem"], li',
    text: (item) => String(item.lot),
    slots: { default: ({ item }) => h('span', String(item.lot)) },
  },
  ChptFixedTable: {
    component: ChptFixedTable,
    items: lots,
    extra: { lot: 'L4', qty: 40 },
    change: { qty: 99 },
    props: (data) => ({ data, columns: [{ title: '批號', dataIndex: 'lot', width: 80 }, { title: '數量', dataIndex: 'qty', width: 80 }] }),
    rows: 'tbody tr',
    text: (item) => String(item.lot),
  },
  ChptTable: {
    component: ChptTable,
    items: lots,
    extra: { lot: 'L4', qty: 40 },
    change: { qty: 99 },
    props: (data) => ({ data, columns: [{ key: 'lot', title: '批號' }, { key: 'qty', title: '數量' }] }),
    rows: 'tbody tr',
    text: (item) => String(item.lot),
  },
  ChptImageViewer: {
    component: ChptImageViewer,
    items: [{ src: 'a.png' }, { src: 'b.png' }, { src: 'c.png' }],
    extra: { src: 'd.png' },
    change: { alt: '改了說明' },
    props: (images) => ({ images, open: true }),
    rows: 'button:has(img)',
    text: (item) => String(item.src),
    mark: (el) => el.querySelector('img')?.getAttribute('src'),
  },
  ChptTimeScrubber: {
    component: ChptTimeScrubber,
    items: [{ time: T + 10 * 60_000, label: '換線' }, { time: T + 20 * 60_000, label: '停機' }, { time: T + 30 * 60_000, label: '復機' }],
    extra: { time: T + 40 * 60_000, label: '抽檢' },
    change: { color: 'purple' },
    props: (events) => ({ events, start: T, end: T + 3_600_000, modelValue: T }),
    rows: 'button[title*=":"]',
    text: (item) => String(item.label),
    mark: (el) => el.getAttribute('title'),
  },
  ChptToolbar: {
    component: ChptToolbar,
    items: [{ label: '新增' }, { label: '複製' }, { label: '刪除' }],
    extra: { label: '匯出' },
    change: { icon: 'add' },
    props: (items) => ({ items, label: '工具列' }),
    rows: '[data-toolbar-item]',
    text: (item) => String(item.label),
  },
}

let wrapper: VueWrapper | undefined
beforeEach(() => {
  // jsdom 沒有排版：標籤都放得下
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
})
afterEach(() => {
  wrapper?.unmount()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

async function open(c: Case) {
  const state = reactive({ items: c.items })
  const fresh = (items: Item[]) => items.map((item) => ({ ...item }))
  wrapper = mount({ render: () => h(c.component as Component, c.props(fresh(state.items)), c.slots) }, { attachTo: document.body })
  await nextTick()
  await nextTick()
  const rows = () => [...document.querySelectorAll(c.rows)]
  /** 這一筆的元素 */
  const of = (item: Item) => rows().find((el) => (c.mark ? c.mark(el) : el.textContent)?.includes(c.text(item)))
  const show = async (items: Item[]) => {
    state.items = items
    await nextTick()
    await nextTick()
  }
  return { rows, of, show }
}

describe.each(Object.entries(CASES))('%s：沒有給 key 的資料', (_, c) => {
  const [first, second, third] = c.items
  it.each<[string, Item[]]>([
    ['重新載入、內容一樣', c.items],
    ['前面多了一筆', [c.extra, ...c.items]],
    ['倒過來排', [third, second, first]],
    ['少了第一筆', [second, third]],
    ['中間那筆的內容變了', [first, { ...second, ...c.change }, third]],
    ['前面多了一筆，中間那筆的內容也變了', [c.extra, first, { ...second, ...c.change }, third]],
  ])('%s：每一列還是原本的元素', async (_title, items) => {
    const { rows, of, show } = await open(c)
    const before = c.items.map(of)
    expect(before.every(Boolean)).toBe(true)
    expect(new Set(before).size).toBe(3)
    await show(items)
    expect(rows()).toHaveLength(items.length)
    for (const [i, item] of c.items.entries()) if (items.some((x) => c.text(x) === c.text(item))) expect(of(item)).toBe(before[i])
  })
})
