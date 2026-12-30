import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'
import { finger, HOLD, holdTimers } from '../shared/finger'

/** 用手指、用滑鼠拖曳：選範圍、填充、改欄寬 */

let w: VueWrapper
/** jsdom 沒有版面：(x, y) = (欄, 列) × 100，標題在第 0 欄、第 0 列 */
const under = (x: number, y: number) => w.find(`[data-rc="${Math.round(y / 100)},${Math.round(x / 100)}"]`)
beforeEach(() => {
  holdTimers()
  document.elementFromPoint = (x, y) => {
    const cell = under(x, y)
    return cell.exists() ? cell.element : null
  }
})
afterEach(() => {
  w.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'elementFromPoint')
})

async function mountIt(props: Record<string, unknown> = {}) {
  w = mount(ChptExcelEditor, { props: { rowCount: 8, colCount: 6, ...props }, attachTo: document.body })
  await nextTick()
}
const cell = (r: number, c: number) => w.find(`[data-rc="${r},${c}"]`)
/** 目前選取的範圍（A1 表示法） */
const selection = () => (w.emitted('selection-change')?.at(-1)?.[0] as { range: string } | undefined)?.range
const api = () => w.vm as unknown as { undo: () => void; getCell: (r: number, c: number) => unknown }
const type = async (r: number, c: number, value: string) => {
  await cell(r, c).trigger('dblclick')
  await w.find('input.cell-editor').setValue(value)
}
const width = (c: number) => (w.findAll('thead th')[c].element as HTMLElement).style.width
const head = (axis: 'row' | 'col', index: number) => w.get<HTMLElement>(`[data-head="${axis},${index}"]`)
/** 標題邊上調大小的把手 */
const grip = (axis: 'row' | 'col', index: number) => head(axis, index).get(`.${axis}-resize-handle`).element
const size = (axis: 'row' | 'col', index: number) => head(axis, index).element.style[axis === 'col' ? 'width' : 'height']
/** 點一下：手指離開之後，瀏覽器才送滑鼠的事件；按下時擋掉的就不送 */
const tap = async (el: Element, x: number, y: number) => {
  const f = finger(el)
  const { defaultPrevented } = f.down(x, y)
  f.up(x, y)
  for (const type of defaultPrevented ? [] : ['mousedown', 'mouseup']) el.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }))
  await nextTick()
}

describe('ChptExcelEditor：手指', () => {
  it('直接滑是捲動：選取的格子不變', async () => {
    await mountIt()
    await cell(1, 1).trigger('mousedown')
    document.dispatchEvent(new MouseEvent('mouseup'))
    const f = finger(cell(3, 2).element)
    f.down(200, 300)
    f.move(200, 340)
    vi.advanceTimersByTime(HOLD * 2)
    f.move(400, 600)
    f.cancel(400, 600)
    expect(selection()).toBe('A1')
  })

  it('按住一下再拖：選取範圍，往回拖會縮小；第二根手指不影響', async () => {
    await mountIt()
    const f = finger(cell(2, 2).element)
    f.down(200, 200)
    vi.advanceTimersByTime(HOLD)
    expect(selection()).toBe('B2')
    f.move(400, 500)
    expect(selection()).toBe('B2:D5')
    const other = finger(cell(7, 6).element, 2)
    other.down(600, 700)
    vi.advanceTimersByTime(HOLD)
    other.move(600, 800)
    other.up(600, 800)
    expect(selection()).toBe('B2:D5')
    f.move(300, 300)
    f.up(300, 300)
    expect(selection()).toBe('B2:C3')
    // 放開之後不再跟著
    f.move(600, 600)
    expect(selection()).toBe('B2:C3')
  })

  it('打到一半去按住別格：先把打的字寫進去；在編輯框裡按住是選字，不是選格子', async () => {
    await mountIt()
    await type(1, 1, '12')
    const inside = finger(w.find('input.cell-editor').element)
    inside.down(100, 100)
    vi.advanceTimersByTime(HOLD)
    inside.move(300, 300)
    inside.up(300, 300)
    expect(selection()).not.toBe('A1:C3')
    const f = finger(cell(2, 2).element)
    f.down(200, 200)
    vi.advanceTimersByTime(HOLD)
    f.up(200, 200)
    await nextTick()
    expect(w.find('input.cell-editor').exists()).toBe(false)
    expect(api().getCell(1, 1)).toBe('12')
    expect(selection()).toBe('B2')
  })

  it('填充拖到一半被系統中斷：不填，選取回到原本的樣子', async () => {
    await mountIt()
    await type(1, 1, '7')
    await w.find('input.cell-editor').trigger('blur')
    await cell(1, 1).trigger('mousedown')
    document.dispatchEvent(new MouseEvent('mouseup'))
    await nextTick()
    const f = finger(w.find('.fill-handle').element)
    f.down(100, 100)
    f.move(100, 400)
    expect(selection()).toBe('A1:A4')
    f.cancel(100, 400)
    expect(selection()).toBe('A1')
    expect(api().getCell(3, 1)).toBeFalsy()
    f.move(100, 600)
    expect(selection()).toBe('A1')
    await nextTick()
    const g = finger(w.find('.fill-handle').element)
    g.down(100, 100)
    g.move(100, 300)
    g.up(100, 300)
    expect(api().getCell(3, 1)).toBe('7')
  })

  it('拉欄寬、列高；被中斷就回到原本的大小，也不多一步復原', async () => {
    await mountIt()
    await type(1, 1, 'A')
    await w.find('input.cell-editor').trigger('blur')
    const before = width(2)
    await tap(head('col', 2).element, 200, 0)
    const f = finger(grip('col', 2))
    f.down(200, 10)
    f.move(260, 10)
    await nextTick()
    const wide = parseFloat(width(2))
    expect(wide).toBe(parseFloat(before) + 60)
    f.cancel(260, 10)
    await nextTick()
    expect(width(2)).toBe(before)
    // 只按一下沒有拉：不算一步
    f.down(200, 10)
    f.up(200, 10)
    api().undo()
    await nextTick()
    expect(api().getCell(1, 1)).toBeFalsy()
    await tap(head('row', 1).element, 0, 100)
    const row = finger(grip('row', 1))
    row.down(10, 100)
    row.move(10, 130)
    row.up(10, 130)
    await nextTick()
    expect(size('row', 1)).toBe('54px')
    api().undo()
    await nextTick()
    expect(size('row', 1)).toBe('24px')
  })
})

describe('ChptExcelEditor：手指按在把手上', () => {
  /** 疊在那裡的，最上面的在前面：填滿的把手蓋在格子上 */
  beforeEach(() => {
    document.elementsFromPoint = (x, y) => {
      const [r, c] = [Math.round(y / 100), Math.round(x / 100)]
      const at = w.find(r && c ? `[data-rc="${r},${c}"]` : `[data-head="${r ? `row,${r}` : `col,${c}`}"]`)
      return [...w.element.querySelectorAll('.fill-handle'), at.element, w.element]
    }
  })
  afterEach(() => void Reflect.deleteProperty(document, 'elementsFromPoint'))
  const values = () => [1, 2, 3].map((r) => api().getCell(r, 2))
  const twice = async (el: Element, x: number, y: number, again = el) => {
    await tap(el, x, y)
    await tap(again, x, y)
    again.dispatchEvent(new MouseEvent('dblclick', { clientX: x, clientY: y, bubbles: true }))
    await nextTick()
  }

  /** ⚠️ 原本整條列標題都算調列高的把手：點不到、按住沒反應，想捲動就改到列高 */
  it('標題還沒選：從它的邊滑過去是捲動，按住是選起來', async () => {
    await mountIt()
    const swipe = async (axis: 'row' | 'col', type: 'touch' | 'pen' = 'touch') => {
      const f = finger(grip(axis, 3), 1, type)
      const [x, y] = axis === 'row' ? [0, 300] : [300, 0]
      expect(f.down(x, y).defaultPrevented).toBe(false)
      f.move(x + 40, y + 40)
      f.up(x + 40, y + 40)
      await nextTick()
      return size(axis, 3)
    }
    expect([await swipe('row'), await swipe('row', 'pen'), await swipe('col')]).toEqual(['24px', '24px', '80px'])
    // 只是裡面有選到的也不算：碰到第一欄、最後一欄的一塊，或是選了整欄，每一列的標題都有
    for (const [from, to] of [[1, 2], [5, 6]]) {
      const f = finger(cell(2, from).element)
      f.down(from * 100, 200)
      vi.advanceTimersByTime(HOLD)
      f.move(to * 100, 400)
      f.up(to * 100, 400)
      await nextTick()
      expect([selection(), await swipe('row')]).toEqual([from === 1 ? 'A2:B4' : 'E2:F4', '24px'])
    }
    await tap(head('col', 3).element, 300, 0)
    expect([await swipe('row'), head('row', 3).classes('head-on')]).toEqual(['24px', true])
    expect(await swipe('col')).toBe('120px')
    await tap(head('row', 3).element, 0, 300)
    expect([await swipe('col'), head('col', 3).classes('head-on')]).toEqual(['120px', true])
    expect(await swipe('row')).toBe('64px')
    await tap(cell(5, 5).element, 500, 500)
    const f = finger(grip('row', 3))
    f.down(0, 300)
    vi.advanceTimersByTime(HOLD)
    f.up(0, 300)
    expect(selection()).toBe('A3:F3')
    const g = finger(grip('col', 2))
    g.down(200, 0)
    vi.advanceTimersByTime(HOLD)
    g.move(400, 100)
    g.up(400, 100)
    expect(selection()).toBe('B1:D8')
  })

  it('選起來的標題：拖它的邊調大小。抖一下不算，拖過之後一路跟著，拖多久都不會變成在選', async () => {
    await mountIt()
    await tap(head('row', 3).element, 0, 300)
    const f = finger(grip('row', 3))
    f.down(0, 300)
    f.move(0, 303)
    await nextTick()
    expect(size('row', 3)).toBe('24px')
    f.move(0, 304)
    f.move(0, 302)
    vi.advanceTimersByTime(HOLD * 2)
    await nextTick()
    expect(size('row', 3)).toBe('26px')
    // 另一根手指按在別格也一樣
    const other = finger(cell(5, 5).element, 2)
    other.down(500, 500)
    vi.advanceTimersByTime(HOLD)
    other.up(500, 500)
    f.move(0, 330)
    f.up(0, 330)
    await nextTick()
    expect([size('row', 3), selection()]).toEqual(['54px', 'A3:F3'])
    api().undo()
    await nextTick()
    expect(size('row', 3)).toBe('24px')
  })

  /** ⚠️ 原本選了一格之後，隔壁格子靠近它的地方、它自己的右下角都點不到 */
  it('點一下：選到手指底下的那一格、那個標題', async () => {
    await mountIt()
    await tap(cell(2, 2).element, 200, 200)
    await tap(w.get('.fill-handle').element, 300, 200)
    expect(selection()).toBe('C2')
    await tap(w.get('.fill-handle').element, 300, 300)
    expect(selection()).toBe('C3')
    await tap(grip('col', 2), 200, 0)
    expect(selection()).toBe('B1:B8')
    // 點在第 4 列標題的最上面，瀏覽器算成第 3 列的把手
    await tap(grip('row', 3), 0, 400)
    expect(selection()).toBe('A4:F4')
    await tap(grip('row', 4), 0, 500)
    expect([selection(), size('row', 4)]).toEqual(['A5:F5', '24px'])
  })

  it('按住不動：打開選單，也是手指底下的那一格、那個標題', async () => {
    await mountIt()
    const opened = async (el: Element, x: number, y: number) => {
      const f = finger(el)
      f.down(x, y)
      vi.advanceTimersByTime(HOLD * 2)
      await nextTick()
      f.up(x, y)
      return document.querySelector('[role="menu"]')?.getAttribute('aria-label')
    }
    expect(await opened(grip('row', 3), 0, 400)).toBe('A4:F4')
    await tap(cell(2, 2).element, 200, 200)
    expect(await opened(w.get('.fill-handle').element, 300, 200)).toBe('C2')
  })

  it('點過之後改用鍵盤打開選單：是作用中那一格的，不是剛才點的', async () => {
    await mountIt()
    await tap(cell(2, 2).element, 200, 200)
    const grid = w.get('.excel-grid')
    await grid.trigger('keydown', { key: 'ArrowDown' })
    await grid.trigger('keydown', { key: 'F10', shiftKey: true })
    await nextTick()
    expect([selection(), document.querySelector('[role="menu"]')?.getAttribute('aria-label')]).toEqual(['B3', 'B3'])
  })

  /** ⚠️ 原本在格子右邊點兩下是往下填滿：底下的資料整排被蓋掉 */
  it('在格子的右下角點兩下：開始打字；滑鼠才是往下填滿', async () => {
    await mountIt({ modelValue: [10, 20, 30].map((n, i) => ({ A: i + 1, B: n })) })
    await tap(cell(1, 2).element, 200, 100)
    const handle = w.get('.fill-handle').element
    await twice(handle, 200, 100)
    expect([cell(1, 2).find('input.cell-editor').exists(), values()]).toEqual([true, [10, 20, 30]])
    // 打到一半的，點別格收下
    await tap(cell(1, 1).element, 100, 100)
    // 點隔壁那一格靠近把手的地方：打的是隔壁那一格
    await twice(w.get('.fill-handle').element, 200, 100, cell(1, 2).element)
    expect([cell(1, 2).find('input.cell-editor').exists(), values()]).toEqual([true, [10, 20, 30]])
    await tap(cell(1, 1).element, 100, 100)
    await tap(cell(1, 2).element, 200, 100)
    const mouse = finger(w.get('.fill-handle').element, 1, 'mouse')
    expect(mouse.down(200, 100).defaultPrevented).toBe(true)
    mouse.up(200, 100)
    await w.get('.fill-handle').trigger('dblclick')
    expect(values()).toEqual([10, 10, 10])
  })

  it('在標題的邊點兩下：選起來的照內容調，還沒選的、點在字上的不動', async () => {
    await mountIt()
    const drag = finger(grip('row', 3), 1, 'mouse')
    drag.down(0, 300)
    drag.move(0, 330)
    drag.up(0, 330)
    await nextTick()
    expect(size('row', 3)).toBe('54px')
    // 點在第 4 列標題的最上面，瀏覽器算成第 3 列的把手
    await twice(grip('row', 3), 0, 400)
    expect([size('row', 3), selection()]).toEqual(['54px', 'A4:F4'])
    await twice(head('row', 3).element, 0, 300)
    expect([size('row', 3), selection()]).toEqual(['54px', 'A3:F3'])
    await twice(grip('row', 3), 0, 300)
    expect([size('row', 3), selection()]).toEqual(['24px', 'A3:F3'])
  })

  it('滑鼠：標題不用先選，移動 1px 就算；按到把手為止，不會跟著選', async () => {
    await mountIt()
    await tap(cell(1, 1).element, 100, 100)
    const f = finger(grip('row', 3), 1, 'mouse')
    expect(f.down(0, 300).defaultPrevented).toBe(true)
    f.move(0, 301)
    f.up(0, 301)
    await nextTick()
    expect([size('row', 3), selection()]).toEqual(['25px', 'A1'])
  })
})

describe('ChptExcelEditor：滑鼠拖曳選取', () => {
  const press = (el: Element, type: string, x: number, y: number) => el.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }))

  it('拖到標題上、表格外面：算最靠近的那一格', async () => {
    await mountIt()
    const box = (el: Element, r: DOMRect) => (el.getBoundingClientRect = () => r)
    const grid = w.find('.excel-grid').element
    box(grid, new DOMRect(0, 0, 640, 840))
    Object.defineProperties(grid, { clientWidth: { value: 640 }, clientHeight: { value: 840 } })
    box(w.find('.grid-corner').element, new DOMRect(0, 0, 60, 60))
    box(w.find('table').element, new DOMRect(0, 0, 640, 840))
    press(cell(3, 3).element, 'mousedown', 300, 300)
    press(document.body, 'mousemove', 300, 10)
    expect(selection()).toBe('C1:C3')
    press(document.body, 'mousemove', 2000, 700)
    expect(selection()).toBe('C3:F7')
    press(document.body, 'mousemove', -500, -500)
    expect(selection()).toBe('A1:C3')
    press(document.body, 'mouseup', 0, 0)
    press(document.body, 'mousemove', 300, 300)
    expect(selection()).toBe('A1:C3')
  })

  it('唯讀：可以選範圍、複製，不能填、不能改欄寬', async () => {
    await mountIt({ editable: false, modelValue: [{ A: '料號', B: '數量' }] })
    press(cell(1, 1).element, 'mousedown', 100, 100)
    press(document.body, 'mousemove', 200, 200)
    press(document.body, 'mouseup', 200, 200)
    expect(selection()).toBe('A1:B2')
    const setData = vi.fn()
    const copy = Object.assign(new Event('copy', { bubbles: true, cancelable: true }), { clipboardData: { setData } })
    w.element.dispatchEvent(copy)
    expect(setData).toHaveBeenCalledWith('text/plain', expect.stringContaining('數量'))
    // 不能填、不能改欄寬：沒有把手，指到也不會變成拖曳的游標
    expect(w.findAll('.fill-handle, .col-resize-handle, .row-resize-handle')).toHaveLength(0)
  })
})
