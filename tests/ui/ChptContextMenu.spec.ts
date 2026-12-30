import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptContextMenu from '@/components/library/ui/ChptContextMenu.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { ContextMenuItem } from '@/components/library/ui/ChptContextMenu.vue'
import { finger, holdTimers } from '../shared/finger'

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

  it('點外面、把點到的東西捲走、視窗變化都會關；選單內捲動不關', async () => {
    mountIt()
    const at = { left: 40, top: 300 }
    vi.spyOn(document.getElementById('cell')!, 'getBoundingClientRect').mockImplementation(() => new DOMRect(at.left, at.top, 80, 20))
    await rightClick(document.getElementById('cell')!)
    menus()[0].dispatchEvent(new Event('pointerdown', { bubbles: true }))
    menus()[0].dispatchEvent(new Event('scroll', { bubbles: true }))
    await nextTick()
    expect(menus()).toHaveLength(1)
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(menus()).toHaveLength(0)
    await rightClick(document.getElementById('cell')!)
    at.top = 270
    document.dispatchEvent(new Event('scroll'))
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

  describe('關掉之後，焦點回到打開前的地方', () => {
    /** 上面有搜尋框，下面有一張表，表裡有正在用的一格 */
    function page(props: Record<string, unknown> = {}) {
      const stamp = ref(0)
      const Page = () => [
        h('input', { id: 'search' }),
        h(ChptContextMenu, { items: ITEMS, ...props }, () => h('div', { id: 'grid', tabindex: 0 }, [h('p', [h('input', { key: stamp.value, class: 'field' })])])),
      ]
      w = mount({ render: Page }, { attachTo: document.body })
      const field = () => document.querySelector<HTMLElement>('.field')!
      return { stamp, field, grid: document.getElementById('grid')!, search: document.getElementById('search')! }
    }

    it('不捲頁面：在下面按右鍵，焦點還在上面的搜尋框', async () => {
      const { search, grid } = page()
      search.focus()
      const given = vi.spyOn(search, 'focus')
      await rightClick(grid)
      item('open')!.click()
      await flushPromises()
      expect(active()).toBe(search)
      expect(given.mock.calls).toEqual([[{ preventScroll: true }]])
    })

    it('那一個已經被換掉的，還給外面那一層', async () => {
      const { field, grid, stamp } = page()
      field().focus()
      await rightClick(grid)
      stamp.value++
      await nextTick()
      await keydown(menus()[0], 'Escape')
      expect(active()).toBe(grid)
    })

    it('捲走、視窗變大小而關掉的也還；點外面的不還，跟著按的地方走', async () => {
      const { field, grid } = page()
      const closed = async (event: Event, on: EventTarget = window) => {
        field().focus()
        await rightClick(grid)
        on.dispatchEvent(event)
        await nextTick()
        expect(menus()).toHaveLength(0)
        return active()
      }
      expect(await closed(new Event('resize'))).toBe(field())
      expect(await closed(new Event('blur'))).toBe(field())
      vi.spyOn(grid, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, menus().length * 50, 80, 20))
      expect(await closed(new Event('scroll'), document)).toBe(field())
      expect(await closed(new Event('pointerdown', { bubbles: true }), document.body)).toBe(document.body)
    })

    it('開著時又開一次（ref 的 openAt），還是回到原本的地方', async () => {
      const { field, grid } = page()
      field().focus()
      await rightClick(grid)
      await w!.findComponent(ChptContextMenu).vm.openAt(20, 30, grid)
      await keydown(menus()[0], 'Escape')
      expect(active()).toBe(field())
    })

    it('關掉時自己把焦點放到別的地方的，不搶回來', async () => {
      const { field, grid, search } = page({ onClose: () => search.focus() })
      field().focus()
      await rightClick(grid)
      await keydown(menus()[0], 'Escape')
      expect(active()).toBe(search)
    })
  })

  it('在選單上按右鍵、Windows 放開選單鍵時，不跳出瀏覽器自己的選單', async () => {
    mountIt()
    await rightClick(document.getElementById('cell')!)
    expect((await rightClick(item('open')!)).defaultPrevented).toBe(true)
    expect(menus()).toHaveLength(1)
  })

  describe('頁面別處捲動時，選單不會被關掉', () => {
    /** 每個元素在畫面上的位置（可以改） */
    const tops = new Map<string, number>()
    beforeEach(() => {
      tops.clear()
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        const own = this.closest('[data-top]')
        return new DOMRect(10, own ? (tops.get(own.getAttribute('data-top')!) ?? 0) : 0, 80, 20)
      })
    })
    afterEach(() => void vi.restoreAllMocks())
    const scrolled = async (el: EventTarget) => {
      el.dispatchEvent(new Event('scroll'))
      await nextTick()
      return menus().length > 0
    }
    /** 一張表：第幾列在哪裡由 tops 決定；旁邊有一個自己會捲的紀錄 */
    function board() {
      const rows = ref(['a', 'b', 'c'])
      const stamp = ref(0)
      const Board = () => [
        h(ChptContextMenu, { items: ITEMS, class: 'target-area' }, () =>
          h('div', { class: 'box', 'data-top': 'box' }, rows.value.map((id) => h('p', { key: id, 'data-top': id }, [h('i', { key: stamp.value, class: 'mark' }, id)]))),
        ),
        h('pre', { class: 'log' }, 'log'),
      ]
      w = mount({ render: Board }, { attachTo: document.body })
      const at = (id: string) => document.querySelector(`[data-top="${id}"] .mark`)!
      return { rows, stamp, at, box: document.querySelector('.box')!, log: document.querySelector('.log')! }
    }

    it('旁邊的紀錄自己捲、差不到一個像素的都不關；點到的那一列移動了才關', async () => {
      const { at, box, log } = board()
      tops.set('b', 200)
      await rightClick(at('b'))
      expect(await scrolled(log)).toBe(true)
      expect(await scrolled(document)).toBe(true)
      tops.set('b', 200.6)
      expect(await scrolled(box)).toBe(true)
      expect(active()).toBe(item('open'))
      tops.set('b', 176)
      expect(await scrolled(box)).toBe(false)
    })

    it('資料更新：前面多一列、瀏覽器補捲之後那一列沒動，選單留著', async () => {
      const { rows, at, box } = board()
      tops.set('b', 200)
      await rightClick(at('b'))
      rows.value = ['x', 'a', 'b', 'c']
      await nextTick()
      expect(await scrolled(box)).toBe(true)
    })

    it('點到的字被換成新的：看它外面那一列；整列都沒了就看外面的框', async () => {
      const { rows, stamp, at, box, log } = board()
      tops.set('b', 200)
      tops.set('box', 100)
      await rightClick(at('b'))
      stamp.value++
      await nextTick()
      expect(await scrolled(log)).toBe(true)
      rows.value = ['a', 'c']
      await nextTick()
      expect(await scrolled(log)).toBe(true)
      tops.set('box', 60)
      expect(await scrolled(box)).toBe(false)
    })

    it('自己呼叫 openAt、沒說點到哪裡的：目標區裡面捲動、整塊移動才關', async () => {
      const { box, log } = board()
      const menu = w!.findComponent(ChptContextMenu)
      const open = async () => {
        await (menu.vm as unknown as { openAt(x: number, y: number): Promise<void> }).openAt(10, 20)
        await flushPromises()
      }
      await open()
      expect(await scrolled(log)).toBe(true)
      expect(await scrolled(box)).toBe(false)
      await open()
      expect(await scrolled(document)).toBe(true)
      vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(() => new DOMRect(10, -50, 80, 20))
      expect(await scrolled(document)).toBe(false)
    })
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

describe('ChptContextMenu：手指長按', () => {
  beforeEach(holdTimers)
  afterEach(() => void vi.useRealTimers())
  /** 長按這麼久（毫秒）打開選單 */
  const LONG = 500
  const click = (el: Element) => {
    const e = new MouseEvent('click', { bubbles: true, cancelable: true })
    el.dispatchEvent(e)
    return e
  }

  it('按住半秒打開，帶回按到的元素；放開時補送的點擊不算，之後才點得到選單', async () => {
    const onClick = vi.fn()
    w = mount(ChptContextMenu, { props: { items: ITEMS }, slots: { default: () => h('p', { id: 'cell', onClick }, 'A-001') }, attachTo: document.body })
    const cell = document.getElementById('cell')!
    const f = finger(cell)
    f.down(100, 120)
    f.move(103, 122)
    vi.advanceTimersByTime(LONG)
    await flushPromises()
    expect(menus()).toHaveLength(1)
    expect(menus()[0].style.left).toBe('100px')
    expect(w.emitted('open')![0][0]).toMatchObject({ target: cell, x: 100, y: 120 })
    f.up(103, 122)
    expect(click(cell).defaultPrevented).toBe(true)
    expect(onClick).not.toHaveBeenCalled()
    click(item('open')!)
    expect(w.emitted('select')).toBeUndefined()
    vi.advanceTimersByTime(500)
    click(item('open')!)
    expect(w.emitted('select')).toHaveLength(1)
    click(cell)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('滑過去、點一下、停用時都不打開', async () => {
    mountIt()
    const f = finger(document.getElementById('cell')!)
    f.down(100, 120)
    f.move(100, 160)
    vi.advanceTimersByTime(LONG * 2)
    f.cancel(100, 160)
    f.down(100, 120)
    f.up(100, 120)
    vi.advanceTimersByTime(LONG * 2)
    await w!.setProps({ disabled: true })
    f.down(100, 120)
    vi.advanceTimersByTime(LONG * 2)
    await flushPromises()
    expect(menus()).toHaveLength(0)
  })

  it('Android 長按會送 contextmenu：只開一次，也不跳出瀏覽器的選單', async () => {
    mountIt()
    const cell = document.getElementById('cell')!
    const f = finger(cell)
    f.down(100, 120)
    vi.advanceTimersByTime(400)
    const native = await rightClick(cell)
    expect(native.defaultPrevented).toBe(true)
    vi.advanceTimersByTime(LONG)
    f.up(100, 120)
    await flushPromises()
    expect(menus()).toHaveLength(1)
    expect(w!.emitted('open')).toHaveLength(1)
  })

  it('長按輸入框是要選字、貼上：留給瀏覽器', async () => {
    w = mount(ChptContextMenu, { props: { items: ITEMS }, slots: { default: () => h('input', { id: 'cell' }) }, attachTo: document.body })
    const cell = document.getElementById('cell')!
    const f = finger(cell)
    f.down(100, 120)
    const native = await rightClick(cell)
    vi.advanceTimersByTime(LONG * 2)
    f.up(100, 120)
    await flushPromises()
    expect(native.defaultPrevented).toBe(false)
    expect(menus()).toHaveLength(0)
    // 滑鼠右鍵照舊打開
    cell.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 2, bubbles: true }))
    await rightClick(cell)
    expect(menus()).toHaveLength(1)
  })

  it('選單包著選單：只開最裡面的那個（右鍵、選單鍵、長按都是）', async () => {
    const inner = vi.fn()
    const outer = vi.fn()
    w = mount(
      { render: () => h(ChptContextMenu, { items: ITEMS, onOpen: outer }, { default: () => h(ChptContextMenu, { items: ITEMS, onOpen: inner }, { default: () => h('p', { id: 'cell' }, 'x') }) }) },
      { attachTo: document.body },
    )
    const cell = document.getElementById('cell')!
    await rightClick(cell)
    expect([inner, outer].map((f) => f.mock.calls.length)).toEqual([1, 0])
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await keydown(cell, 'F10', { shiftKey: true })
    expect([inner, outer].map((f) => f.mock.calls.length)).toEqual([2, 0])
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    const f = finger(cell)
    f.down(100, 120)
    vi.advanceTimersByTime(LONG)
    await flushPromises()
    f.up(100, 120)
    expect([inner, outer].map((f) => f.mock.calls.length)).toEqual([3, 0])
  })
})
