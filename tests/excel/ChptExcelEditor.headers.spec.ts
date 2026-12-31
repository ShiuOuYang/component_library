import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'
import { finger, HOLD, holdTimers } from '../shared/finger'

/** 欄標題、列標題：選好幾整欄（列）、一起調寬、照內容調寬；調過的就是那麼寬；凍結到哪裡看得出來 */

let w: VueWrapper
/** jsdom 沒有版面：(x, y) = (欄, 列) × 100，標題在第 0 欄、第 0 列 */
beforeEach(() => {
  document.elementFromPoint = (x, y) => {
    const cell = w.find(`[data-rc="${Math.round(y / 100)},${Math.round(x / 100)}"]`)
    return cell.exists() ? cell.element : null
  }
})
afterEach(() => {
  w.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'elementFromPoint')
})

const LOTS = Array.from({ length: 4 }, (_, i) => ({ A: `LOT-${i + 1}`, B: '電容 0402 100nF 16V', C: i }))
async function mountIt(props: Record<string, unknown> = {}) {
  w = mount(ChptExcelEditor, { props: { modelValue: LOTS, rowCount: 8, colCount: 6, ...props }, attachTo: document.body })
  await nextTick()
  // 表格 640 × 840，標題寬、高 60
  const box = (el: Element, r: DOMRect) => (el.getBoundingClientRect = () => r)
  const grid = w.get('.excel-grid').element
  Object.defineProperties(grid, { clientWidth: { value: 640 }, clientHeight: { value: 840 } })
  for (const el of [grid, w.get('table').element]) box(el, new DOMRect(0, 0, 640, 840))
  box(w.get('.grid-corner').element, new DOMRect(0, 0, 60, 60))
}
const cell = (r: number, c: number) => w.find(`[data-rc="${r},${c}"]`)
const head = (axis: 'row' | 'col', index: number) => w.get<HTMLElement>(`[data-head="${axis},${index}"]`)
const selection = () => (w.emitted('selection-change')?.at(-1)?.[0] as { range: string } | undefined)?.range
const active = async () => {
  await nextTick()
  return w.get<HTMLInputElement>('[data-name-box]').element.value
}
const at = (type: string, x: number, y: number, init: MouseEventInit = {}) => new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, ...init })
const down = (el: Element, x: number, y: number, init: MouseEventInit = {}) => el.dispatchEvent(at('mousedown', x, y, init))
const move = (x: number, y: number) => document.body.dispatchEvent(at('mousemove', x, y))
const up = () => document.body.dispatchEvent(at('mouseup', 0, 0))
const press = (el: Element, init: MouseEventInit = {}) => {
  down(el, 0, 0, init)
  up()
}
const api = () => w.vm as unknown as { undo: () => void; addSheet: () => void }
const tool = (name: string) => w.get(`button[aria-label^="${name}"]`).trigger('click')
const settled = async () => {
  for (let i = 0; i < 3; i++) await nextTick()
}
const width = (c: number) => head('col', c).element.style.width
const height = (r: number) => head('row', r).element.style.height
/** 用滑鼠拖一欄（列）的邊 */
async function resize(axis: 'row' | 'col', index: number, by: number) {
  const handle = finger(head(axis, index).get(`.${axis}-resize-handle`).element, 1, 'mouse')
  handle.down(0, 0)
  handle.move(axis === 'col' ? by : 0, axis === 'row' ? by : 0)
  handle.up(0, 0)
  await nextTick()
}

describe('選好幾整欄、整列', () => {
  it('按著標題拖：連著選，往回拖會縮小；放開之後不再跟著', async () => {
    await mountIt()
    down(head('col', 2).element, 200, 10)
    expect(selection()).toBe('B1:B8')
    move(400, 10)
    expect(selection()).toBe('B1:D8')
    // 拖到格子上面也是整欄
    move(300, 500)
    expect(selection()).toBe('B1:C8')
    // 往前拖過頭
    move(100, 10)
    expect([selection(), await active()]).toEqual(['A1:B8', 'B1'])
    up()
    move(600, 10)
    expect(selection()).toBe('A1:B8')

    down(head('row', 3).element, 10, 300)
    move(10, 500)
    expect(selection()).toBe('A3:F5')
    move(400, 200)
    expect([selection(), await active()]).toEqual(['A2:F3', 'A3'])
    up()
  })

  it('按著 Shift 點別的標題：從作用中的那一欄（列）連著選，再拖也是', async () => {
    await mountIt()
    press(cell(4, 3).element)
    press(head('col', 5).element, { shiftKey: true })
    expect([selection(), await active()]).toEqual(['C1:E8', 'C4'])
    press(head('col', 1).element, { shiftKey: true })
    expect(selection()).toBe('A1:C8')
    down(head('row', 6).element, 10, 600, { shiftKey: true })
    expect(selection()).toBe('A4:F6')
    move(10, 700)
    expect(selection()).toBe('A4:F7')
    up()
  })

  it('選到的欄、列，標題也標出來', async () => {
    await mountIt()
    const marked = () => w.findAll('.head-on').map((el) => el.attributes('data-head'))
    expect(marked()).toEqual(['col,1', 'row,1'])
    press(cell(2, 3).element)
    press(cell(3, 4).element, { shiftKey: true })
    await nextTick()
    expect(marked()).toEqual(['col,3', 'col,4', 'row,2', 'row,3'])
  })

  it('按右鍵：選好的留著，按在外面的才換過去；不會開始拖', async () => {
    await mountIt()
    press(head('col', 2).element)
    press(head('col', 3).element, { shiftKey: true })
    down(head('col', 3).element, 300, 10, { button: 2 })
    expect(selection()).toBe('B1:C8')
    move(500, 10)
    expect(selection()).toBe('B1:C8')
    up()
    down(head('col', 5).element, 500, 10, { button: 2 })
    expect(selection()).toBe('E1:E8')
    down(head('row', 2).element, 10, 200, { button: 2 })
    expect(selection()).toBe('A2:F2')

    // 格子也是
    press(cell(2, 2).element)
    press(cell(4, 4).element, { shiftKey: true })
    down(cell(3, 3).element, 300, 300, { button: 2 })
    move(500, 500)
    expect([selection(), await active()]).toEqual(['B2:D4', 'B2'])
    for (const [r, c] of [[1, 3], [5, 3], [3, 1], [3, 5]]) {
      press(cell(2, 2).element)
      press(cell(4, 4).element, { shiftKey: true })
      down(cell(r, c).element, c * 100, r * 100, { button: 2 })
      expect(selection(), `${r},${c}`).toBe(`${'ABCDEF'[c - 1]}${r}`)
    }
    // 中鍵是捲動
    const middle = selection()
    down(cell(7, 1).element, 100, 700, { button: 1 })
    down(head('col', 1).element, 100, 10, { button: 1 })
    expect(selection()).toBe(middle)
  })

  it('用手指：直接滑是捲動；按住一下選整欄，再拖連著選', async () => {
    holdTimers()
    await mountIt()
    const slide = finger(head('col', 3).element)
    slide.down(300, 10)
    slide.move(200, 10)
    vi.advanceTimersByTime(HOLD * 2)
    slide.up(200, 10)
    expect(selection()).toBeUndefined()

    const hold = finger(head('col', 2).element)
    hold.down(200, 10)
    vi.advanceTimersByTime(HOLD)
    expect(selection()).toBe('B1:B8')
    hold.move(400, 10)
    expect(selection()).toBe('B1:D8')
    hold.up(400, 10)

    const row = finger(head('row', 2).element)
    row.down(10, 200)
    vi.advanceTimersByTime(HOLD)
    row.move(10, 400)
    row.up(10, 400)
    expect(selection()).toBe('A2:F4')

    // 接著在格子上拖，選的是格子
    const cells = finger(cell(1, 1).element)
    cells.down(100, 100)
    vi.advanceTimersByTime(HOLD)
    cells.move(200, 200)
    cells.up(200, 200)
    expect(selection()).toBe('A1:B2')
  })
})

describe('欄寬、列高', () => {
  it('調過的就是那麼寬，放不下的切掉；沒調過的由內容撐開', async () => {
    await mountIt()
    const display = (r: number, c: number) => cell(r, c).get<HTMLElement>('.cell-display').element.style.maxWidth
    expect([head('col', 2).element.style.maxWidth, display(1, 2)]).toEqual(['', ''])
    await resize('col', 2, -20)
    // 格線 1px
    expect([width(2), head('col', 2).element.style.maxWidth, display(1, 2)]).toEqual(['60px', '60px', '59px'])
    expect([head('col', 1).element.style.maxWidth, display(1, 1)]).toEqual(['', ''])
    // 最窄 48
    await resize('col', 2, -100)
    expect(width(2)).toBe('48px')
  })

  it('合併的格子：蓋住的欄都調過才切', async () => {
    await mountIt({ modelValue: [{ A: '不良分析報告：本月累計' }] })
    press(cell(1, 1).element)
    press(cell(1, 2).element, { shiftKey: true })
    await tool('合併儲存格')
    const title = () => cell(1, 1).get<HTMLElement>('.cell-display').element.style.maxWidth
    await resize('col', 1, -20)
    expect(title()).toBe('')
    await resize('col', 2, 10)
    expect(title()).toBe(`${60 + 90 - 1}px`)
  })

  it('選了好幾整欄：調其中一個就全部一樣寬，算一步復原', async () => {
    await mountIt()
    press(head('col', 2).element)
    press(head('col', 4).element, { shiftKey: true })
    await resize('col', 3, 40)
    expect([1, 2, 3, 4, 5].map(width)).toEqual(['80px', '120px', '120px', '120px', '80px'])
    // 調的不是選到的：只有那一欄
    await resize('col', 5, 10)
    expect([2, 5].map(width)).toEqual(['120px', '90px'])
    api().undo()
    api().undo()
    await nextTick()
    expect([1, 2, 3, 4, 5].map(width)).toEqual(Array(5).fill('80px'))

    // 選的是幾格，不是整欄：只有那一欄
    press(cell(1, 2).element)
    press(cell(2, 4).element, { shiftKey: true })
    await resize('col', 3, 40)
    expect([2, 3, 4].map(width)).toEqual(['80px', '120px', '80px'])

    press(head('row', 2).element)
    press(head('row', 3).element, { shiftKey: true })
    await resize('row', 2, 16)
    expect([1, 2, 3, 4].map(height)).toEqual(['24px', '40px', '40px', '24px'])
  })

  it('鍵盤：選了好幾整欄再按 Alt + Shift + →，一起變寬', async () => {
    await mountIt()
    press(head('col', 1).element)
    press(head('col', 2).element, { shiftKey: true })
    await w.get('.excel-grid').trigger('keydown', { key: 'ArrowRight', altKey: true, shiftKey: true })
    expect([1, 2, 3].map(width)).toEqual(['88px', '88px', '80px'])
  })

  it('鍵盤：Alt + Shift + 0 恢復成照內容，欄寬、列高一起算一步；沒調過的不算', async () => {
    await mountIt()
    const reset = () => w.get('.excel-grid').trigger('keydown', { key: ')', code: 'Digit0', altKey: true, shiftKey: true })
    await resize('col', 2, 40)
    await resize('row', 3, 10)
    press(cell(3, 2).element)
    await reset()
    expect([width(2), height(3)]).toEqual(['80px', '24px'])
    await reset()
    api().undo()
    await nextTick()
    expect([width(2), height(3)]).toEqual(['120px', '34px'])
    // 別的欄、別的列不動
    press(cell(1, 1).element)
    await reset()
    expect([width(2), height(3)]).toEqual(['120px', '34px'])
    // 選了整列：只管列高
    press(head('row', 3).element)
    press(head('row', 1).element, { shiftKey: true })
    await reset()
    expect([width(2), height(3)]).toEqual(['120px', '24px'])
    // 選了整欄：只管欄寬，選到的都算
    await resize('row', 1, 10)
    await resize('col', 1, 20)
    press(head('col', 1).element)
    press(head('col', 2).element, { shiftKey: true })
    await reset()
    expect([width(1), width(2), height(1)]).toEqual(['80px', '80px', '34px'])
  })

  it('鍵盤：沒調過的從畫面上實際的寬度開始', async () => {
    await mountIt()
    vi.spyOn(head('col', 2).element, 'offsetWidth', 'get').mockReturnValue(150)
    press(cell(1, 2).element)
    await w.get('.excel-grid').trigger('keydown', { key: 'ArrowRight', altKey: true, shiftKey: true })
    expect(width(2)).toBe('158px')
  })

  it('雙擊標題的邊：照內容的寬度；選了好幾整欄就一起。沒調過的不算一步', async () => {
    await mountIt()
    press(head('col', 1).element)
    press(head('col', 2).element, { shiftKey: true })
    await resize('col', 1, 40)
    await resize('row', 2, 30)
    await head('col', 2).get('.col-resize-handle').trigger('dblclick')
    expect([1, 2].map((c) => [width(c), head('col', c).element.style.maxWidth])).toEqual([['80px', ''], ['80px', '']])
    api().undo()
    await nextTick()
    expect([1, 2].map(width)).toEqual(['120px', '120px'])

    await head('row', 2).get('.row-resize-handle').trigger('dblclick')
    expect(height(2)).toBe('24px')
    // 雙擊沒調過的：下一次復原是上一個動作
    await head('row', 4).get('.row-resize-handle').trigger('dblclick')
    api().undo()
    await nextTick()
    expect(height(2)).toBe('54px')
    // 雙擊邊不是編輯格子
    expect(w.find('input.cell-editor').exists()).toBe(false)
  })

  it('唯讀：照樣能選整欄，沒有調寬的把手', async () => {
    await mountIt({ editable: false })
    down(head('col', 2).element, 200, 10)
    move(300, 10)
    up()
    expect(selection()).toBe('B1:C8')
    expect(w.findAll('.col-resize-handle, .row-resize-handle, .fill-handle')).toHaveLength(0)
    await w.setProps({ editable: true })
    expect(w.findAll('.col-resize-handle')).toHaveLength(6)
    expect(w.findAll('.row-resize-handle')).toHaveLength(8)
  })
})

describe('凍結到哪裡', () => {
  const edges = (side: 'right' | 'bottom') => w.findAll(`.freeze-${side}`).map((el) => el.attributes('data-rc') ?? el.attributes('data-head'))

  it('最後一個凍結的欄、列有一條線，標題也有；取消就沒有', async () => {
    await mountIt({ rowCount: 4, colCount: 4 })
    expect([edges('right'), edges('bottom')]).toEqual([[], []])
    press(cell(3, 2).element)
    await tool('凍結到')
    expect(edges('right')).toEqual(['col,1', '1,1', '2,1', '3,1', '4,1'])
    expect(edges('bottom')).toEqual(['row,2', '2,1', '2,2', '2,3', '2,4'])
    await tool('取消凍結')
    expect([edges('right'), edges('bottom')]).toEqual([[], []])
  })

  it('合併的格子看它蓋到的最後一欄、最後一列', async () => {
    await mountIt({ modelValue: [], rowCount: 4, colCount: 4 })
    press(cell(1, 1).element)
    press(cell(2, 2).element, { shiftKey: true })
    await tool('合併儲存格')
    press(cell(3, 3).element)
    await tool('凍結到')
    expect(edges('right')).toEqual(['col,2', '1,1', '3,2', '4,2'])
    expect(edges('bottom')).toEqual(['1,1', 'row,2', '2,3', '2,4'])
  })
})

describe('雙擊填充控點', () => {
  const text = (r: number, c: number) => (cell(r, c).find('.cell-display').exists() ? cell(r, c).get('.cell-display').text() : '')
  const fill = async () => {
    await w.get('.fill-handle').trigger('dblclick')
    await settled()
  }

  it('往下填到左邊那一欄連著的最後一列，公式跟著平移；算一步，填好的選起來', async () => {
    await mountIt({ modelValue: [{ A: 1, B: '=A1*2' }, { A: 2 }, { A: 3 }, {}, { A: 5 }] })
    press(cell(1, 2).element)
    await nextTick()
    await fill()
    expect([1, 2, 3, 4, 5].map((r) => text(r, 2))).toEqual(['2', '4', '6', '', ''])
    expect(selection()).toBe('B1:B3')
    expect(w.find('input.cell-editor').exists()).toBe(false)
    expect((w.emitted('update:modelValue') as unknown[][])).toHaveLength(1)
    api().undo()
    await nextTick()
    expect([1, 2, 3].map((r) => text(r, 2))).toEqual(['2', '', ''])
  })

  it('左邊沒有就看右邊；選了兩格的照數列延伸', async () => {
    await mountIt({ modelValue: [{ A: 1, B: 'a' }, { A: 2, B: 'b' }, { B: 'c' }, { B: 'd' }] })
    press(cell(1, 1).element)
    press(cell(2, 1).element, { shiftKey: true })
    await nextTick()
    await fill()
    expect([1, 2, 3, 4, 5].map((r) => text(r, 1))).toEqual(['1', '2', '3', '4', ''])
    expect(selection()).toBe('A1:A4')
  })

  it('兩邊都沒有：什麼都不做，不算一步', async () => {
    await mountIt({ modelValue: [{ A: 1, C: 7 }] })
    press(cell(1, 3).element)
    await nextTick()
    const before = w.emitted('selection-change')!.length
    await fill()
    expect([text(1, 3), text(2, 3), selection()]).toEqual(['7', '', 'C1'])
    expect([w.emitted('update:modelValue'), w.emitted('selection-change')!.length]).toEqual([undefined, before])
    expect(w.get('button[aria-label^="復原"]').attributes('aria-disabled') ?? w.get('button[aria-label^="復原"]').attributes('disabled')).toBeDefined()
  })
})
