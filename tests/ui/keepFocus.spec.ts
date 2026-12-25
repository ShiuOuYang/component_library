import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, type VNode } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { ChptAlert, ChptButton, ChptConfirmHost, ChptFileList, ChptFormList, ChptList, ChptModal, ChptPagination, ChptPhotoCapture, ChptQRCode, ChptQueryBuilder, ChptTabs, ChptTag, ChptTagList, ChptToast, useConfirm, useToast } from '@/components/library'
import type { QbGroup } from '@/components/library/shared/queryBuilder'
import { focusedName, pressKey, settle } from '../shared/pressKey'

/** 按了之後自己不見、停用的按鈕：真正的元件用鍵盤按下去，焦點到哪裡 */
let w: VueWrapper
const show = (render: () => VNode | VNode[]) => {
  w = mount({ render: () => h('div', [render()].flat()) }, { attachTo: document.body })
}
const named = (name: string | RegExp) =>
  [...document.querySelectorAll('button, input, [role="tab"]')].find((el) => {
    const text = el.getAttribute('aria-label') || el.textContent!.trim()
    return typeof name === 'string' ? text === name : name.test(text)
  })
const press = (name: string | RegExp, key?: string) => pressKey(named(name), key)

afterEach(() => {
  w?.unmount()
  useToast().toasts.splice(0)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('按了之後不見了', () => {
  it('ChptTagList 的 ✕：下一個標籤的，最後一個就往前', async () => {
    const items = ref(['SMT', '回焊', 'AOI'])
    show(() => h(ChptTagList, { items: items.value, closable: true, overflow: 'wrap', onClose: (_: unknown, i: number) => items.value.splice(i, 1) }))
    await press('關閉 回焊')
    expect(focusedName()).toBe('關閉 AOI')
    await press('關閉 AOI')
    expect(focusedName()).toBe('關閉 SMT')
  })

  it('頁面自己排的 ChptTag、ChptAlert：旁邊同樣的；都關掉了就回到原本的地方', async () => {
    const tags = ref(['A', 'B'])
    const alerts = ref(['斷線', '缺料'])
    show(() => [
      h('input', { 'aria-label': '搜尋' }),
      h('p', tags.value.map((t) => h(ChptTag, { key: t, closable: true, label: t, onClose: () => (tags.value = tags.value.filter((x) => x !== t)) }, () => t))),
      h('section', alerts.value.map((t) => h(ChptAlert, { key: t, closable: true, title: t, onClose: () => (alerts.value = alerts.value.filter((x) => x !== t)) }))),
    ])
    ;(named('搜尋') as HTMLElement).focus()
    await press('關閉 A')
    expect(focusedName()).toBe('關閉 B')
    await press('關閉 B')
    expect(focusedName()).toBe('搜尋')
    const close = () => document.querySelectorAll('section button')
    const [, second] = close()
    await pressKey(close()[0])
    expect(document.activeElement).toBe(second)
    await pressKey(second)
    expect(focusedName()).toBe('搜尋')
  })

  it('ChptToast 都關掉了：回到按之前的那一個', async () => {
    show(() => [h(ChptButton, () => '儲存'), h(ChptToast)])
    ;(named('儲存') as HTMLElement).focus()
    useToast().error('儲存失敗', 0)
    await settle()
    await pressKey(document.querySelector('[role="alert"] button, [role="status"] button'))
    expect(useToast().toasts).toHaveLength(0)
    expect(focusedName()).toBe('儲存')
  })

  it('ChptTabs 的 ✕、ChptFileList 的刪除', async () => {
    const tabs = ref([{ label: 'WO-1' }, { label: 'WO-2' }, { label: 'WO-3' }])
    const active = ref(0)
    show(() => h(ChptTabs, { tabs: tabs.value, modelValue: active.value, 'onUpdate:modelValue': (v: number) => (active.value = v), closable: true, onClose: (i: number) => tabs.value.splice(i, 1) }))
    await pressKey([...document.querySelectorAll('[role="tab"]')][1], 'Delete')
    expect(tabs.value.map((t) => t.label)).toEqual(['WO-1', 'WO-3'])
    expect(focusedName()).toMatch(/^WO-/)
    w.unmount()

    const files = ref(['a.pdf', 'b.pdf'].map((name) => ({ key: name, name, url: `https://files.example.com/${name}` })))
    show(() => h(ChptFileList, { items: files.value, removable: true, confirmRemove: false, onRemove: (_: unknown, i: number) => files.value.splice(i, 1) }))
    await press(/刪除.*a\.pdf/)
    expect(focusedName()).toMatch(/刪除.*b\.pdf/)
  })

  it('ChptQueryBuilder 刪除條件：下一個條件；後面是群組時不會停在「刪除群組」', async () => {
    const query = ref<QbGroup>({ id: 'root', combinator: 'and', rules: [{ id: 'r1', field: 'qty', op: 'gt', value: 1 }, { id: 'r2', field: 'qty', op: 'lt', value: 9 }, { id: 'g1', combinator: 'or', rules: [{ id: 'r3', field: 'qty', op: 'eq', value: 5 }] }] })
    show(() => h(ChptQueryBuilder, { fields: [{ key: 'qty', label: '數量', type: 'number' }], modelValue: query.value, 'onUpdate:modelValue': (v: QbGroup | null) => (query.value = v!) }))
    const row = () => document.activeElement!.closest('li')!
    await pressKey(document.querySelectorAll('[data-remove-rule]')[1])
    expect(query.value.rules).toHaveLength(2)
    expect([focusedName(), row().dataset.row]).toEqual(['刪除條件', 'rule'])
  })

  it('ChptList 載入更多：等載完了再交回來，停在第一筆新的', async () => {
    const items = ref([{ title: 'a' }])
    const loading = ref(false)
    show(() => h(ChptList<{ title: string }>, { items: items.value, hasMore: items.value.length < 3, loading: loading.value, onLoadMore: () => (loading.value = true) }))
    const more = async (title: string) => {
      loading.value = false
      items.value.push({ title })
      await settle()
    }
    await press('載入更多')
    expect(focusedName()).toBe('')
    await more('b')
    expect([document.activeElement!.tagName, focusedName()]).toEqual(['LI', 'b'])
    // 都載完了、按鈕不見了也一樣
    await press('載入更多')
    await more('c')
    expect(named('載入更多')).toBeUndefined()
    expect([document.activeElement!.tagName, focusedName()]).toEqual(['LI', 'c'])
  })

  it('ChptQRCode 重新產生：停在原地', async () => {
    const status = ref<'expired' | 'loading' | 'active'>('expired')
    show(() => h(ChptQRCode, { value: 'WO-1', status: status.value, onRefresh: () => (status.value = 'loading') }))
    await press(/重新產生/)
    status.value = 'active'
    await settle()
    expect(document.activeElement!.querySelector('svg')).not.toBeNull()
  })

  it('ChptPhotoCapture 開啟相機：好了之後在快門上', async () => {
    let ready = (_: unknown): void => {}
    vi.stubGlobal('isSecureContext', true)
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => new Promise((r) => (ready = r)), enumerateDevices: () => Promise.resolve([]) } })
    show(() => h(ChptPhotoCapture, { modelValue: [] }))
    await press(/開啟相機/)
    expect(focusedName()).toBe('')
    ready({ getTracks: () => [], getVideoTracks: () => [] })
    await settle()
    expect(focusedName()).toBe('拍照')
  })
})

describe('按了之後停用了：焦點還在，按了沒有反應', () => {
  it('ChptPagination 翻到最後一頁', async () => {
    const page = ref(1)
    show(() => h(ChptPagination, { currentPage: page.value, itemsPerPage: 10, totalItems: 20, 'onUpdate:currentPage': (p: number) => (page.value = p) }))
    const next = named(/下一頁/)!
    await pressKey(next)
    expect(page.value).toBe(2)
    expect(document.activeElement).toBe(next)
    expect([next.hasAttribute('disabled'), next.getAttribute('aria-disabled')]).toEqual([false, 'true'])
    await pressKey(next)
    expect(page.value).toBe(2)
    page.value = 1
    await nextTick()
    await pressKey(next)
    expect(page.value).toBe(2)
  })

  it('ChptFormList 下移到最後一筆、刪到下限', async () => {
    type Row = { n: number }
    const list = ref<Row[]>([{ n: 1 }, { n: 2 }, { n: 3 }])
    const order = () => list.value.map((row) => row.n)
    show(() => h(ChptFormList<Row>, { modelValue: list.value, 'onUpdate:modelValue': (v: Row[]) => (list.value = v), prop: 'n', label: '量測', min: 2, sortable: true, createItem: () => ({ n: 0 }) }, { default: ({ item }: { item: Row }) => String(item.n) }))
    const down = named(/第 2 筆.*下移|下移.*第 2 筆/)!
    await pressKey(down)
    expect(order()).toEqual([1, 3, 2])
    expect(document.activeElement).toBe(down)
    expect(down.getAttribute('aria-disabled')).toBe('true')
    await press(/刪除第 1 筆/)
    expect(order()).toEqual([3, 2])
    expect(focusedName()).toMatch(/筆/)
  })
})

describe('在視窗裡按的', () => {
  const rows = () => {
    const list = ref(['WO-1', 'WO-2', 'WO-3'])
    const { confirm } = useConfirm()
    show(() => [
      h(ChptList<string>, { items: list.value, itemKey: (n: string) => n }, {
        default: ({ item }: { item: string }) =>
          h(ChptButton, { 'aria-label': `刪除 ${item}`, onClick: async () => (await confirm({ title: '刪除？', confirmText: '刪除' })) && (list.value = list.value.filter((x) => x !== item)) }, () => '刪除'),
      }),
      h(ChptConfirmHost),
    ])
    return list
  }
  const inDialog = (text: string) => [...document.querySelectorAll('[role="alertdialog"] button')].find((b) => b.textContent!.trim() === text)

  it('確認刪除：那一列不見了，焦點到下一列', async () => {
    const list = rows()
    await press('刪除 WO-2')
    expect(document.activeElement!.closest('[role="alertdialog"]')).not.toBeNull()
    await pressKey(inDialog('刪除'))
    expect(list.value).toEqual(['WO-1', 'WO-3'])
    expect(focusedName()).toBe('刪除 WO-3')
  })

  it('取消：回到原本的那一列', async () => {
    rows()
    await press('刪除 WO-2')
    await pressKey(inDialog('取消'))
    expect(focusedName()).toBe('刪除 WO-2')
  })

  it('視窗裡的按鈕不見了：焦點留在視窗裡', async () => {
    const step = ref(1)
    show(() => h(ChptModal, { modelValue: true, title: '建立工單' }, () => (step.value === 1 ? h('div', { key: 1 }, [h('button', { type: 'button', onClick: () => (step.value = 2) }, '下一步')]) : h('div', { key: 2 }, [h('input', { 'aria-label': '數量' }), h('button', { type: 'button' }, '送出')]))))
    await settle()
    await press('下一步')
    expect(focusedName()).toBe('數量')
  })
})
