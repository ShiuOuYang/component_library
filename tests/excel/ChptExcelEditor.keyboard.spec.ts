import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'

/** 只用鍵盤走得進來、走得出去；工具列不擋路；用滑鼠時公式列、格式選單、工具列照常 */

let wrapper: VueWrapper
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

async function mountEditor(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptExcelEditor, { props: { rowCount: 8, colCount: 5, ...props }, attachTo: document.body })
  await nextTick()
  return wrapper
}
const grid = () => wrapper.find('.excel-grid')
const cell = (r: number, c: number) => wrapper.find(`[data-rc="${r},${c}"]`)
const text = (r: number, c: number) => (cell(r, c).find('.cell-display').exists() ? cell(r, c).find('.cell-display').text() : '')
const active = () => (wrapper.find('input[readonly]').element as HTMLInputElement).value
const bar = () => wrapper.find<HTMLInputElement>('.formula-input')
const tools = () => wrapper.findAll<HTMLElement>('[role="toolbar"] button, [role="toolbar"] select')
const tool = (name: string) => tools().find((b) => b.attributes('aria-label')?.startsWith(name))!
const focused = () => (document.activeElement as HTMLElement).getAttribute('aria-label') ?? ''
const hint = () => wrapper.find('[data-excel-leave]')
/** 作用中那一格裡看不見的輸入框，隨時可以打字 */
const waiting = () => wrapper.get('.cell-active > .cell-ready').element

/** 送出按鍵；回傳有沒有被攔下來（沒攔的瀏覽器會照自己的做，例如 Tab 往下走） */
async function press(target: Element, key: string, init: KeyboardEventInit = {}): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  await nextTick()
  return event.defaultPrevented
}
/** 用滑鼠點：按下時沒被攔的才會拿到焦點 */
async function mouse(el: Element): Promise<void> {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse' }))
  const free = el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  if (free) (el as HTMLElement).focus()
  document.dispatchEvent(new MouseEvent('mouseup'))
  ;(el as HTMLElement).click()
  await nextTick()
}

describe('ChptExcelEditor 工具列', () => {
  it('二十幾個按鈕只有一個 Tab 停靠點；←→、Home／End 移動，停用的跳過', async () => {
    await mountEditor()
    const stops = () => tools().filter((b) => b.attributes('tabindex') === '0').map((b) => b.attributes('aria-label') ?? b.attributes('title'))
    expect(tools().length).toBeGreaterThan(20)
    // 復原、重做還不能用
    expect(stops()).toEqual([expect.stringContaining('剪下')])
    const at = () => document.activeElement!
    ;(tool('剪下').element as HTMLElement).focus()
    expect(await press(at(), 'ArrowRight')).toBe(true)
    expect(focused()).toContain('複製')
    expect(stops()).toEqual([expect.stringContaining('複製')])
    await press(at(), 'End')
    expect(at().tagName).toBe('SELECT')
    await press(at(), 'ArrowRight')
    expect(focused()).toContain('剪下')
    await press(at(), 'ArrowLeft')
    await press(at(), 'Home')
    expect(focused()).toContain('剪下')
    // 上下鍵留給格式選單，瀏覽器的快捷鍵不攔
    expect(await press(at(), 'ArrowDown')).toBe(false)
    expect(await press(at(), 'ArrowRight', { altKey: true })).toBe(false)
  })

  it('按鈕說得出名稱、有沒有開著；按一下有作用，焦點留在按鈕上', async () => {
    await mountEditor()
    expect(tools().every((b) => (b.attributes('aria-label') ?? b.attributes('title'))!.length > 1)).toBe(true)
    const bold = tool('粗體')
    expect(bold.attributes('aria-pressed')).toBe('false')
    expect(tool('剪下').attributes('aria-pressed')).toBeUndefined()
    ;(bold.element as HTMLElement).focus()
    // 按鈕上的 Enter、空白鍵由瀏覽器變成 click，表格不能當成「往下一格」「開始編輯」攔掉
    expect(await press(bold.element, 'Enter')).toBe(false)
    expect(await press(bold.element, ' ')).toBe(false)
    await bold.trigger('click')
    expect(tool('粗體').attributes('aria-pressed')).toBe('true')
    expect(document.activeElement).toBe(bold.element)
    expect(tool('復原').attributes('disabled')).toBeUndefined()
  })

  it('用滑鼠按：焦點留在表格，可以接著打字', async () => {
    await mountEditor()
    expect(document.activeElement).toBe(waiting())
    await mouse(tool('粗體').element)
    expect(document.activeElement).toBe(waiting())
    expect(tool('粗體').attributes('aria-pressed')).toBe('true')
  })

  it('數值格式：用滑鼠挑完回到表格，用鍵盤換的焦點留著', async () => {
    await mountEditor()
    const select = wrapper.find<HTMLSelectElement>('[role="toolbar"] select')
    const pick = async (value: string) => {
      select.element.value = value
      await select.trigger('change')
    }
    select.element.focus()
    await press(select.element, 'ArrowDown')
    await pick('0%')
    expect(document.activeElement).toBe(select.element)
    // 選單打得開：按下時沒有被攔
    expect(select.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))).toBe(true)
    select.element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse' }))
    await pick('#,##0')
    expect(document.activeElement).toBe(waiting())
  })
})

describe('ChptExcelEditor 走得進來、走得出去', () => {
  it('Tab 是移到旁邊那格；剛走進來就按 Tab 時提示怎麼離開，按 Esc 之後的 Tab 交給瀏覽器', async () => {
    await mountEditor()
    expect(hint().classes()).toEqual(['sr-only'])
    expect(grid().attributes('aria-describedby')).toBe(hint().attributes('id'))
    expect(await press(grid().element, 'Tab')).toBe(true)
    expect(active()).toBe('B1')
    expect([hint().classes(), hint().text()]).toEqual([['excel-leave'], '按 Esc 再按 Tab，離開表格'])

    await press(grid().element, 'Escape')
    expect(hint().text()).toBe('再按一次 Tab，離開表格')
    // Shift 本身不算「別的按鍵」：往回離開
    await press(grid().element, 'Shift', { shiftKey: true })
    expect(await press(grid().element, 'Tab', { shiftKey: true })).toBe(false)
    expect(active()).toBe('B1')
    await grid().trigger('focusout')
    expect(hint().classes()).toEqual(['sr-only'])
  })

  it('按過 Esc 又做別的事：Tab 恢復成移到旁邊；做過事的不再提示', async () => {
    await mountEditor()
    await press(grid().element, 'Escape')
    await press(grid().element, 'ArrowDown')
    expect(hint().classes()).toEqual(['sr-only'])
    expect(await press(grid().element, 'Tab')).toBe(true)
    expect(active()).toBe('B2')
    expect(hint().classes()).toEqual(['sr-only'])
    await press(grid().element, 'Escape')
    await mouse(cell(3, 3).element)
    expect(await press(grid().element, 'Tab')).toBe(true)
    expect(active()).toBe('D3')
  })

  it('一打開就能打字；別的東西拿著焦點時不搶', async () => {
    await mountEditor()
    expect(document.activeElement).toBe(waiting())
    wrapper.unmount()
    const search = document.body.appendChild(document.createElement('input'))
    search.focus()
    await mountEditor()
    expect(document.activeElement).toBe(search)
  })
})

describe('ChptExcelEditor 公式列', () => {
  const type = async (value: string) => {
    bar().element.value = value
    await bar().trigger('input')
  }

  it('用滑鼠點得到；打到一半點別的格子，寫進原本那一格，不會兩格都有', async () => {
    await mountEditor()
    await mouse(bar().element)
    expect(document.activeElement).toBe(bar().element)
    expect(bar().attributes('aria-label')).toBe('公式列')
    await type('=1+2')
    await mouse(cell(3, 2).element)
    expect([text(1, 1), text(3, 2), active()]).toEqual(['3', '', 'B3'])
    expect(bar().element.value).toBe('')
  })

  it('Tab：沒改內容是經過，改了收下並移到旁邊；Enter 收下並回到表格', async () => {
    await mountEditor()
    bar().element.focus()
    expect(await press(bar().element, 'Tab')).toBe(false)
    expect(await press(bar().element, 'Tab', { shiftKey: true })).toBe(false)
    await type('7')
    expect(await press(bar().element, 'Tab')).toBe(true)
    expect([text(1, 1), active()]).toEqual(['7', 'B1'])
    bar().element.focus()
    await type('8')
    await press(bar().element, 'Enter')
    expect(text(1, 2)).toBe('8')
    expect(document.activeElement).toBe(waiting())
  })

  it('插入函式：按鈕說得出名稱、面板開著沒有', async () => {
    await mountEditor()
    const fx = wrapper.find('[aria-label="插入函式"]')
    expect(fx.attributes('aria-expanded')).toBe('false')
    await fx.trigger('click')
    expect(fx.attributes('aria-expanded')).toBe('true')
  })
})

describe('ChptExcelEditor 欄寬、列高', () => {
  const size = () => [cell(1, 1).attributes('style') ?? '', wrapper.findAll('.grid-col-header')[0].attributes('style') ?? ''].join(';')
  const width = () => Number(/(?:^|[;\s])width: (\d+)px/.exec(size())?.[1])
  const height = () => Number(/(?:^|[;\s])height: (\d+)px/.exec([size(), wrapper.findAll('.grid-row-header')[0].attributes('style')].join(';'))?.[1])
  const alt = { altKey: true, shiftKey: true }

  it('Alt + Shift + 方向鍵改作用中那一欄、那一列；按著不放算一步復原；唯讀時不動', async () => {
    await mountEditor()
    const [w, h] = [width(), height()]
    expect(await press(grid().element, 'ArrowRight', alt)).toBe(true)
    expect(width()).toBe(w + 8)
    await press(grid().element, 'ArrowRight', { ...alt, repeat: true })
    await press(grid().element, 'ArrowDown', alt)
    expect([width(), height()]).toEqual([w + 16, h + 4])
    expect(active()).toBe('A1')
    await tool('復原').trigger('click')
    await tool('復原').trigger('click')
    expect([width(), height()]).toEqual([w, h])
    // 有下限
    for (let i = 0; i < 9; i++) await press(grid().element, 'ArrowLeft', alt)
    expect(width()).toBe(48)

    wrapper.unmount()
    await mountEditor({ editable: false })
    await press(grid().element, 'ArrowRight', alt)
    expect(width()).toBe(w)
  })
})
