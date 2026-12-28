import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptToolbar, { type ToolbarItem } from '@/components/library/ui/ChptToolbar.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

// jsdom 沒有排版：每顆按鈕 80px、「更多」32px、分隔線 1px；容器寬度由 containerWidth 決定
let containerWidth = 1000
beforeEach(() => {
  containerWidth = 1000
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.hasAttribute('data-measure-item')) return 80
    if (this.hasAttribute('data-measure-more')) return 32
    if (this.hasAttribute('data-measure-divider')) return 1
    return 0
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute('data-chpt-toolbar') ? containerWidth : 0
  })
})
const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})

const items: ToolbarItem[] = [
  { key: 'new', label: '新增', icon: 'add', primary: true },
  { key: 'edit', label: '編輯', icon: 'edit' },
  { key: 'copy', label: '複製', icon: 'content_copy', disabled: true },
  { key: 'export', label: '匯出', icon: 'download', divided: true },
  { key: 'delete', label: '刪除', icon: 'delete', danger: true },
]

async function mountIt(props: Record<string, unknown> = {}, width = 1000) {
  containerWidth = width
  const w = mount(ChptToolbar, { props: { items, label: '工單操作', ...props }, attachTo: document.body })
  mounted.push(w)
  await nextTick()
  ;(w.vm as unknown as { recompute: () => void }).recompute()
  await nextTick()
  return w
}
const itemButtons = (w: VueWrapper) => w.findAll('[data-toolbar-item]')
const more = (w: VueWrapper) => w.find('[data-toolbar-more]')
const tabStops = (w: VueWrapper) => w.findAll('button').filter((b) => b.attributes('tabindex') === '0')

describe('ChptToolbar', () => {
  it('role=toolbar、名稱、水平方向；放得下時全部顯示、沒有「更多」', async () => {
    const w = await mountIt()
    const bar = w.find('[data-chpt-toolbar]')
    expect(bar.attributes('role')).toBe('toolbar')
    expect(bar.attributes('aria-label')).toBe('工單操作')
    expect(bar.attributes('aria-orientation')).toBe('horizontal')
    expect(itemButtons(w)).toHaveLength(5)
    expect(more(w).exists()).toBe(false)
    expect(w.findAll('[role="separator"]')).toHaveLength(1)
  })

  it('放不下時後面的收進「更多」：300px → 顯示 3 個，其餘 2 個在選單裡', async () => {
    const w = await mountIt({}, 300)
    // 每項 80 + 間距 4；「匯出」前的分隔線另加 13。可用 300 − 32 = 268 → 84 + 84 + 84 = 252 放得下 3 個
    expect(itemButtons(w).map((b) => b.text())).toEqual(['add新增', 'edit編輯', 'content_copy複製'])
    expect(more(w).attributes('aria-label')).toBe('更多')
    expect(more(w).attributes('aria-haspopup')).toBe('menu')
    await more(w).trigger('click')
    expect(w.findAll('[role="menuitem"]').map((m) => m.text())).toEqual(['download匯出', 'delete刪除'])
  })

  it('變寬時再展開回來', async () => {
    const w = await mountIt({}, 300)
    expect(itemButtons(w)).toHaveLength(3)
    containerWidth = 1000
    ;(w.vm as unknown as { recompute: () => void }).recompute()
    await nextTick()
    expect(itemButtons(w)).toHaveLength(5)
    expect(more(w).exists()).toBe(false)
  })

  it('放得下時前面多了一顆：焦點留在最後一顆上，沒有先被收進「更多」', async () => {
    const w = await mountIt()
    const last = itemButtons(w)[4].element as HTMLElement
    last.focus()
    await w.setProps({ items: [{ key: 'print', label: '列印' }, ...items] })
    await nextTick()
    expect(itemButtons(w)).toHaveLength(6)
    expect(document.activeElement).toBe(last)
    expect(last.isConnected).toBe(true)
  })

  it('按工具列按鈕與選單項目都送 action；停用的不送', async () => {
    const w = await mountIt({}, 300)
    await itemButtons(w)[1].trigger('click')
    await itemButtons(w)[2].trigger('click') // 停用
    await more(w).trigger('click')
    await w.findAll('[role="menuitem"]')[1].trigger('click')
    expect(w.emitted('action')?.map(([it]) => (it as ToolbarItem).key)).toEqual(['edit', 'delete'])
  })

  it('roving tabindex：只有一個 Tab 停留點；← → 移動略過停用、頭尾循環，Home / End', async () => {
    const w = await mountIt()
    expect(tabStops(w)).toHaveLength(1)
    const b = itemButtons(w)
    ;(b[0].element as HTMLElement).focus()
    await b[0].trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(b[1].element)
    await b[1].trigger('keydown', { key: 'ArrowRight' }) // 跳過停用的「複製」
    expect(document.activeElement).toBe(b[3].element)
    await b[3].trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(b[4].element)
    await b[4].trigger('keydown', { key: 'ArrowRight' }) // 循環
    expect(document.activeElement).toBe(b[0].element)
    await b[0].trigger('keydown', { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(b[4].element)
    await b[4].trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(b[0].element)
    await nextTick()
    expect(tabStops(w).map((x) => x.element)).toEqual([b[0].element])
  })

  it('「更多」在輪替裡；在選單裡按方向鍵不會移動工具列焦點', async () => {
    const w = await mountIt({}, 300)
    const b = itemButtons(w)
    ;(b[1].element as HTMLElement).focus()
    await b[1].trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(more(w).element)
    await more(w).trigger('keydown', { key: 'ArrowDown' }) // 開選單並聚焦第一項
    await nextTick()
    const first = w.findAll('[role="menuitem"]')[0]
    expect(document.activeElement).toBe(first.element)
    await first.trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(w.findAll('[role="menuitem"]')[1].element)
  })

  it('Tab 停留點不會落在停用的按鈕上；點擊聚焦時停留點跟著移動', async () => {
    const w = await mountIt({ items: [{ label: '暫停', disabled: true }, ...items.slice(1)] })
    expect(tabStops(w).map((x) => x.text())).toEqual(['edit編輯'])
    const b = itemButtons(w)
    ;(b[3].element as HTMLElement).focus()
    await b[3].trigger('focusin')
    await nextTick()
    expect(tabStops(w).map((x) => x.element)).toEqual([b[3].element])
  })

  it('iconOnly：label 當名稱並有 title；primary / danger 樣式', async () => {
    const w = await mountIt({ items: [{ label: '重新整理', icon: 'refresh', iconOnly: true }, items[0], items[4]] })
    const b = itemButtons(w)
    expect(b[0].attributes('aria-label')).toBe('重新整理')
    expect(b[0].attributes('title')).toBe('重新整理')
    expect(b[1].attributes('aria-label')).toBeUndefined()
    expect(b[1].classes()).toContain('bg-accent-solid')
    expect(b[2].classes()).toContain('text-danger')
  })

  it('overflow=false：換行、不量測、不收合', async () => {
    const w = await mountIt({ overflow: false }, 100)
    expect(w.find('[data-chpt-toolbar]').classes()).toContain('flex-wrap')
    expect(itemButtons(w)).toHaveLength(5)
    expect(w.find('[data-measure-item]').exists()).toBe(false)
  })

  it('量測用的副本不在無障礙樹上；預設名稱與英文語系', async () => {
    const w = await mountIt({ label: '' }, 300)
    const m = w.find('[data-measure-item]').element.parentElement!.parentElement!
    expect(m.getAttribute('aria-hidden')).toBe('true')
    expect(m.hasAttribute('inert')).toBe(true)
    // 0×0 + overflow:hidden：副本不會撐出捲動範圍
    expect(m.classList.contains('overflow-hidden')).toBe(true)
    expect(m.classList.contains('w-0')).toBe(true)
    expect(w.find('[data-chpt-toolbar]').attributes('aria-label')).toBe('工具列')
    const en = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptToolbar, { items })) }, { attachTo: document.body })
    mounted.push(en)
    expect(en.find('[data-chpt-toolbar]').attributes('aria-label')).toBe('Toolbar')
  })

  it('「更多」左邊放不下選單時改成往右展開（不跑出螢幕左緣）', async () => {
    const w = await mountIt({}, 300)
    const dd = () => w.findComponent({ name: 'ChptDropdown' })
    const rect = (right: number) => vi.spyOn(more(w).element, 'getBoundingClientRect').mockReturnValue({ right, left: right - 32 } as DOMRect)
    rect(100)
    await more(w).trigger('click')
    expect(dd().props('placement')).toBe('bottom-start')
    await more(w).trigger('click') // 關閉
    rect(600)
    await more(w).trigger('click')
    expect(dd().props('placement')).toBe('bottom-end')
  })

  it('menuSide=top：選單往上展開，左右對齊規則不變', async () => {
    const w = await mountIt({ menuSide: 'top' }, 300)
    const dd = () => w.findComponent({ name: 'ChptDropdown' })
    vi.spyOn(more(w).element, 'getBoundingClientRect').mockReturnValue({ right: 600, left: 568 } as DOMRect)
    await more(w).trigger('click')
    expect(dd().props('placement')).toBe('top-end')
  })
})
