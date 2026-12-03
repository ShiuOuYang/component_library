import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptContextMenu from '@/components/library/ui/ChptContextMenu.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { ContextMenuItem } from '@/components/library/ui/ChptContextMenu.vue'

const ITEMS: ContextMenuItem[] = [
  { key: 'open', label: '開啟', icon: 'open_in_new', shortcut: 'Enter' },
  { key: 'copy', label: '複製', disabled: true },
  {
    key: 'export',
    label: '匯出',
    children: [
      { key: 'csv', label: 'CSV' },
      { key: 'xlsx', label: 'Excel', disabled: true },
      { key: 'pdf', label: 'PDF' },
    ],
  },
  { key: 'pin', label: '固定', checked: true },
  { key: 'del', label: '刪除', danger: true, divided: true },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  document.body.innerHTML = ''
})
function mountIt(props: Record<string, unknown> = {}) {
  w = mount(ChptContextMenu, {
    props: { items: ITEMS, ...props },
    slots: { default: () => h('table', [h('tr', { 'data-row': 'r1' }, [h('td', { tabindex: 0, id: 'cell' }, 'A-001')])]) },
    attrs: { class: 'target-area' },
    attachTo: document.body,
  })
  return w
}
const menus = () => document.querySelectorAll<HTMLElement>('[role="menu"]')
const item = (key: string, level = 0) => menus()[level]?.querySelector<HTMLElement>(`[data-item="${key}"]`) ?? null
const active = () => document.activeElement as HTMLElement
function keydown(el: Element, key: string, extra: KeyboardEventInit = {}) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }))
  return flushPromises()
}
async function rightClick(el: Element, x = 100, y = 120) {
  const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y })
  el.dispatchEvent(ev)
  await flushPromises()
  return ev
}

describe('ChptContextMenu', () => {
  it('右鍵打開、項目樣式、class 綁到目標區、點選帶回 target', async () => {
    mountIt()
    expect(w!.find('.target-area').exists()).toBe(true)
    const cell = document.getElementById('cell')!
    const ev = await rightClick(cell)
    expect(ev.defaultPrevented).toBe(true)
    expect(menus()).toHaveLength(1)
    expect(menus()[0].getAttribute('aria-label')).toBe('右鍵選單')
    expect(menus()[0].style.left).toBe('100px')
    expect(menus()[0].style.visibility).toBe('visible')
    // 焦點在第一個可用的項目
    expect(active()).toBe(item('open'))
    expect(item('copy')!.getAttribute('aria-disabled')).toBe('true')
    expect(item('export')!.getAttribute('aria-haspopup')).toBe('menu')
    expect(item('export')!.getAttribute('aria-expanded')).toBe('false')
    expect(item('pin')!.getAttribute('role')).toBe('menuitemcheckbox')
    expect(item('pin')!.getAttribute('aria-checked')).toBe('true')
    expect(menus()[0].querySelector('[role="separator"]')).not.toBeNull()
    expect(item('open')!.textContent).toContain('Enter')
    expect(w!.emitted('open')![0][0]).toMatchObject({ target: cell, x: 100, y: 120 })
    // 點停用的：沒反應
    item('copy')!.click()
    await nextTick()
    expect(menus()).toHaveLength(1)
    item('del')!.click()
    await flushPromises()
    expect(menus()).toHaveLength(0)
    const [picked, ctx] = w!.emitted('select')![0] as [ContextMenuItem, { target: Element }]
    expect(picked.key).toBe('del')
    expect(ctx.target.closest('tr')!.getAttribute('data-row')).toBe('r1')
    expect(w!.emitted('close')).toHaveLength(1)
  })

  it('鍵盤：Shift+F10 打開、移動、子選單、Escape 一層層關、焦點歸還', async () => {
    mountIt()
    const cell = document.getElementById('cell')!
    cell.focus()
    await keydown(cell, 'F10', { shiftKey: true })
    expect(menus()).toHaveLength(1)
    const m0 = menus()[0]
    await keydown(m0, 'ArrowDown') // 略過停用的「複製」
    expect(active()).toBe(item('export'))
    await keydown(m0, 'End')
    expect(active()).toBe(item('del'))
    await keydown(m0, 'ArrowDown') // 循環
    expect(active()).toBe(item('open'))
    await keydown(m0, 'ArrowUp')
    expect(active()).toBe(item('del'))
    await keydown(m0, 'Home')
    await keydown(m0, 'ArrowDown')
    await keydown(m0, 'ArrowRight')
    expect(menus()).toHaveLength(2)
    expect(item('export')!.getAttribute('aria-expanded')).toBe('true')
    expect(item('export')!.getAttribute('aria-controls')).toBe(menus()[1].id)
    expect(menus()[1].getAttribute('aria-label')).toBe('匯出')
    expect(active()).toBe(item('csv', 1))
    await keydown(menus()[1], 'ArrowDown') // 略過停用的 Excel
    expect(active()).toBe(item('pdf', 1))
    await keydown(menus()[1], 'ArrowLeft')
    expect(menus()).toHaveLength(1)
    expect(active()).toBe(item('export'))
    await keydown(m0, 'Enter') // Enter 也能開子選單
    expect(menus()).toHaveLength(2)
    await keydown(menus()[1], 'Escape')
    expect(menus()).toHaveLength(1)
    await keydown(menus()[0], 'Escape')
    expect(menus()).toHaveLength(0)
    expect(active()).toBe(cell)
    // 選單鍵打開，空白鍵執行
    await keydown(cell, 'ContextMenu')
    await keydown(menus()[0], ' ')
    expect((w!.emitted('select')![0][0] as ContextMenuItem).key).toBe('open')
    // 子選單的項目執行
    await keydown(cell, 'ContextMenu')
    item('export')!.click()
    await flushPromises()
    item('pdf', 1)!.click()
    await flushPromises()
    expect((w!.emitted('select')![1][0] as ContextMenuItem).key).toBe('pdf')
    expect(menus()).toHaveLength(0)
    // Tab 全關
    await keydown(cell, 'ContextMenu')
    await keydown(menus()[0], 'Tab')
    expect(menus()).toHaveLength(0)
  })

  it('滑鼠移到有子選單的項目會打開，移到其他項目會關', async () => {
    mountIt()
    await rightClick(document.getElementById('cell')!)
    item('export')!.dispatchEvent(new MouseEvent('mouseenter'))
    await flushPromises()
    expect(menus()).toHaveLength(2)
    // 再移一次：維持
    item('export')!.dispatchEvent(new MouseEvent('mouseenter'))
    await flushPromises()
    expect(menus()).toHaveLength(2)
    item('pin')!.dispatchEvent(new MouseEvent('mouseenter'))
    await flushPromises()
    expect(menus()).toHaveLength(1)
  })

  it('點外面、捲動、視窗變化都會關；選單內捲動不關', async () => {
    mountIt()
    await rightClick(document.getElementById('cell')!)
    menus()[0].dispatchEvent(new Event('pointerdown', { bubbles: true }))
    menus()[0].dispatchEvent(new Event('scroll', { bubbles: true }))
    await nextTick()
    expect(menus()).toHaveLength(1)
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(menus()).toHaveLength(0)
    await rightClick(document.getElementById('cell')!)
    window.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(menus()).toHaveLength(0)
    await rightClick(document.getElementById('cell')!)
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(menus()).toHaveLength(0)
    // 沒開時這些事件不會出錯
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    window.dispatchEvent(new Event('blur'))
    expect(w!.emitted('close')).toHaveLength(3)
  })

  it('超出視窗往內移；子選單右邊放不下時翻到左邊', async () => {
    mountIt()
    const sizes = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200)
    const heights = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300)
    await rightClick(document.getElementById('cell')!, window.innerWidth - 50, window.innerHeight - 20)
    expect(menus()[0].style.left).toBe(`${window.innerWidth - 8 - 200}px`)
    expect(menus()[0].style.top).toBe(`${window.innerHeight - 8 - 300}px`)
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 900, right: 1000, top: 50, bottom: 82, width: 100, height: 32, x: 900, y: 50, toJSON: () => ({}) } as DOMRect)
    item('export')!.click()
    await flushPromises()
    expect(menus()[1].style.left).toBe(`${900 - 200}px`)
    expect(menus()[1].style.top).toBe('46px')
    sizes.mockRestore()
    heights.mockRestore()
    rect.mockRestore()
  })

  it('beforeOpen 可以取消或換項目、停用、沒有項目、expose、英文', async () => {
    mountIt({ beforeOpen: () => false })
    await rightClick(document.getElementById('cell')!)
    expect(menus()).toHaveLength(0)
    w!.unmount()
    mountIt({ beforeOpen: () => [{ key: 'only', label: '只有這個' }] })
    await rightClick(document.getElementById('cell')!)
    expect(menus()[0].querySelectorAll('[role="menuitem"]')).toHaveLength(1)
    w!.unmount()
    mountIt({ beforeOpen: () => undefined, items: [] })
    await rightClick(document.getElementById('cell')!)
    expect(menus()).toHaveLength(0)
    w!.unmount()
    mountIt({ disabled: true })
    const ev = await rightClick(document.getElementById('cell')!)
    expect(ev.defaultPrevented).toBe(false)
    await keydown(document.getElementById('cell')!, 'ContextMenu')
    expect(menus()).toHaveLength(0)
    w!.unmount()
    const ww = mountIt({ label: '儲存格操作' })
    const api = ww.vm as unknown as { openAt: (x: number, y: number) => Promise<void>; close: () => void }
    await api.openAt(10, 20)
    await flushPromises()
    expect(menus()[0].getAttribute('aria-label')).toBe('儲存格操作')
    api.close()
    await nextTick()
    expect(menus()).toHaveLength(0)
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(ChptContextMenu, { items: ITEMS }, { default: () => h('div', { id: 'en' }, 'x') }) }) }, { attachTo: document.body })
    await rightClick(document.getElementById('en')!)
    expect(menus()[0].getAttribute('aria-label')).toBe('Context menu')
  })
})
