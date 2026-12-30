import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { colName } from '@/components/library/excel/formula/cellRef'
import { api, bar, cell, clear, click, head, heard, key, layOut, offer, press, select, selected, show, start, text, tip, tool, w } from '../shared/excelEditor'
import { settle } from '../shared/pressKey'

/** 排序：整列一起動，標題留在原位，猜錯了換過來。排哪幾列、哪幾欄另外在 sorting.spec.ts 測 */
beforeEach(layOut)
afterEach(clear)

/** 一列一個字串，用 | 隔開；數字放的是數字 */
const rows = (lines: string[]) =>
  lines.map((line) => Object.fromEntries(line.split('|').flatMap((part, i) => (part ? [[colName(i + 1), /^\d+$/.test(part) ? Number(part) : part]] : []))))
/** 畫面上的，也是一列一個字串 */
const shown = (count = 4, cols = 3) =>
  Array.from({ length: count }, (_, i) => Array.from({ length: cols }, (__, j) => w.element.querySelector(`[data-rc="${i + 1},${j + 1}"]`)?.textContent ?? '').join('|'))

const bold = (r: number, c: number) => (cell(r, c).element as HTMLElement).style.fontWeight === 'bold'

const HEAD = '品名|數量|位置'
const [SCREW, WASHER, NUT] = ['螺絲|30|A1', '墊片|5|B2', '螺帽|120|A3']
const stock = (props = {}) => show({ modelValue: rows([HEAD, SCREW, WASHER, NUT]), ...props })
const [UP, DOWN] = ['由小到大排序', '由大到小排序']

const items = () => [...document.querySelectorAll<HTMLButtonElement>('[role="menu"] button')]
/** 在這一格按右鍵，傳回排序的那幾項 */
async function menu(r: number, c: number) {
  await press(cell(r, c).element, { button: 2 })
  cell(r, c).element.dispatchEvent(new MouseEvent('contextmenu', { button: 2, bubbles: true, cancelable: true }))
  await settle()
  return items().map((el) => el.querySelector('.truncate')!.textContent!).filter((name) => /排|標題/.test(name))
}
async function choose(name: string) {
  items().find((el) => el.querySelector('.truncate')!.textContent === name)!.click()
  await settle()
}

describe('排序', () => {
  it('只點一格：整列一起動，標題留在原位；說排了哪裡，選到的還是那一格', async () => {
    vi.useFakeTimers()
    await stock()
    await click(cell(3, 2).element)
    await tool(UP)
    expect(shown()).toEqual([HEAD, WASHER, SCREW, NUT])
    expect([tip(), offer().text(), selected()]).toEqual(['第 2～4 列依 B 欄由小到大排好了，第 1 列是標題，留在原位', '第 1 列也要排', 'B3'])
    vi.advanceTimersByTime(100)
    expect(heard()).toBe('第 2～4 列依 B 欄由小到大排好了，第 1 列是標題，留在原位')
    expect(w.emitted('update:modelValue')).toEqual([[rows([HEAD, WASHER, SCREW, NUT])]])

    await tool(DOWN)
    expect(shown()).toEqual([HEAD, NUT, SCREW, WASHER])
    expect(tip()).toMatch(/由大到小排好了/)
    // 按了別的就收起來
    await key('ArrowDown')
    expect(tip()).toBe('')
    await key('Ctrl+z', 'Ctrl+z')
    expect(shown()).toEqual([HEAD, SCREW, WASHER, NUT])
  })

  it('點欄名也是：不會只有那一欄動', async () => {
    await stock()
    await click(head('col', 2).element)
    await tool(DOWN)
    expect(shown()).toEqual([HEAD, NUT, SCREW, WASHER])
    expect(selected()).toBe('B1:B8')
  })

  it('點合併的欄名也是', async () => {
    await show({ modelValue: rows(['品名|上半年', '|一月|二月', 'b|3|4', 'a|1|2']) })
    for (const [from, to] of [[[1, 1], [2, 1]], [[1, 2], [1, 3]]] as [[number, number], [number, number]][]) {
      await select(from, to)
      await tool('合併儲存格')
    }
    await click(cell(1, 1).element)
    await tool(UP)
    expect(shown()).toEqual(['品名|上半年|', '|一月|二月', 'a|1|2', 'b|3|4'])
  })

  it('格式、公式跟著那一列', async () => {
    await stock()
    await click(cell(3, 1).element)
    await tool('粗體')
    await start(3, 4, '=B3*2')
    await key('Enter')
    await click(cell(2, 2).element)
    await tool(UP)
    expect([bold(2, 1), bold(3, 1), text(2, 4), text(3, 4)]).toEqual([true, false, '10', ''])
    await click(cell(2, 4).element)
    expect(bar().element.value).toBe('=B2*2')
  })

  it('選了好幾欄的只動那幾欄：旁邊沒動的說出來', async () => {
    await stock()
    await select([2, 2], [4, 1])
    await tool(UP)
    expect(shown()).toEqual([HEAD, '墊片|5|A1', '螺絲|30|B2', '螺帽|120|A3'])
    // 上面還有內容：不用問第二列是不是標題
    expect([tip(), offer().exists()]).toEqual(['第 2～4 列依 B 欄由小到大排好了，只動了 A～B 欄', false])
  })

  it('不能排的說為什麼，內容不動，也不算一步', async () => {
    const stop = async (lines: string[], at: [number, number] | 'B', merge?: [[number, number], [number, number]]) => {
      await show({ modelValue: rows(lines), rowCount: 12 })
      if (merge) {
        await select(...merge)
        await tool('合併儲存格')
      }
      await click(at === 'B' ? head('col', 2).element : cell(...at).element)
      const [before, steps] = [shown(6), w.emitted('update:modelValue')?.length]
      await tool(UP)
      expect([shown(6), w.emitted('update:modelValue')?.length, offer().exists()]).toEqual([before, steps, false])
      const said = tip()
      clear()
      layOut()
      return said
    }
    expect(await stop([HEAD, SCREW, WASHER, NUT], [7, 5])).toBe('這裡沒有可以排序的資料')
    expect(await stop([HEAD, 'a|3', '|1', 'b|2'], [2, 2], [[2, 1], [3, 1]])).toBe('A2:A3 是合併的，取消合併才能排序')
    expect(await stop([HEAD, 'a|3', 'b|1', '小計|=SUM(B2:B3)', 'c|2', 'd|1', '小計|=SUM(B5:B6)'], 'B')).toBe('第 4 列是小計，請點其中一組裡的一格再排序')
    expect(await stop([HEAD, SCREW, WASHER, '', '人員|時數', '小明|8', '小華|7'], 'B')).toBe('第 5 列開始是另一張表，請點要排的那一張裡的一格再排序')
    // 上一次排好時的按鈕不會留著
    await stock()
    await click(cell(3, 2).element)
    await tool(UP)
    expect(offer().exists()).toBe(true)
    await click(cell(7, 5).element)
    await tool(UP)
    expect([tip(), offer().exists()]).toEqual(['這裡沒有可以排序的資料', false])
  })

  it('程式呼叫 undo() 復原的，剛才說的也收起來', async () => {
    await stock()
    await click(cell(3, 2).element)
    await tool(UP)
    api().undo()
    await settle()
    expect([tip(), shown()]).toEqual(['', [HEAD, SCREW, WASHER, NUT]])
  })
})

describe('標題猜錯了', () => {
  const ALL = [WASHER, SCREW, NUT, HEAD]

  it('按旁邊的按鈕換過來，再按一次又換回去；只算一步', async () => {
    await stock()
    await click(cell(2, 2).element)
    await tool(UP)
    await click(offer().element)
    expect(shown()).toEqual(ALL)
    expect([tip(), offer().text(), selected()]).toEqual(['第 1～4 列依 B 欄由小到大排好了', '第 1 列是標題', 'B2'])
    await click(offer().element)
    expect(shown()).toEqual([HEAD, WASHER, SCREW, NUT])
    expect(offer().text()).toBe('第 1 列也要排')
    // 程式跳到別的地方：換的還是剛才排的那一塊
    api().goTo('F8')
    await settle()
    await click(offer().element)
    expect(shown()).toEqual(ALL)
    await key('Ctrl+z')
    expect(shown()).toEqual([HEAD, SCREW, WASHER, NUT])
    expect(await key('Ctrl+z')).toBe(true)
    expect(shown()).toEqual([HEAD, SCREW, WASHER, NUT])
  })

  it('上面還有大標題：換過來的是欄名那一列，大標題一直不動', async () => {
    await show({ modelValue: rows(['名冊', '姓名|部門|班別', '小明|製造|早', '小華|品保|晚']) })
    await select([1, 1], [1, 3])
    await tool('合併儲存格')
    await click(cell(3, 1).element)
    await tool(DOWN)
    expect([tip(), offer().text()]).toEqual(['第 3～4 列依 A 欄由大到小排好了，第 2 列是標題，留在原位', '第 2 列也要排'])
    await click(offer().element)
    expect([tip(), offer().text()]).toEqual(['第 2～4 列依 A 欄由大到小排好了，第 1 列是標題，留在原位', '第 2 列是標題'])
    expect(shown(1)).toEqual(['名冊||'])
    await click(offer().element)
    expect(offer().text()).toBe('第 2 列也要排')
  })

  it('又做了別的事、變成唯讀：按鈕就沒有了，不會復原到別的', async () => {
    await stock()
    api().addSheet()
    api().switchSheet(0)
    await click(cell(2, 2).element)
    await tool(UP)
    await w.setProps({ editable: false })
    expect([tip(), offer().exists()]).toEqual(['第 2～4 列依 B 欄由小到大排好了，第 1 列是標題，留在原位', false])
    await w.setProps({ editable: true })
    expect(offer().exists()).toBe(true)
    api().removeSheet(1)
    await settle()
    expect(offer().exists()).toBe(false)
    expect(await menu(2, 2)).toEqual(['依 B 欄由小到大排序', '依 B 欄由大到小排序'])
  })

  it('用滑鼠按的時候焦點留在表格：接著打字、用方向鍵', async () => {
    await stock()
    await click(cell(2, 2).element)
    await tool(UP)
    const was = document.activeElement
    expect(was).toBe(cell(2, 2).get('input').element)
    await click(offer().element)
    expect(document.activeElement).toBe(was)
  })

  it('本來就是這個順序：不算一步，猜錯了一樣可以換；之前做的不會跟著復原', async () => {
    await show({ modelValue: rows([HEAD, WASHER, SCREW, NUT]) })
    await click(cell(4, 2).element)
    await tool('粗體')
    const steps = w.emitted('update:modelValue')!.length
    await tool(UP)
    expect([tip(), offer().text()]).toEqual(['第 2～4 列本來就是依 B 欄由小到大，第 1 列是標題，留在原位', '第 1 列也要排'])
    expect(w.emitted('update:modelValue')).toHaveLength(steps)
    await click(offer().element)
    expect([shown(), bold(3, 2)]).toEqual([ALL, true])
    await key('Ctrl+z')
    expect([shown(), bold(4, 2)]).toEqual([[HEAD, WASHER, SCREW, NUT], true])
    await key('Ctrl+z')
    expect(bold(4, 2)).toBe(false)
    expect(w.get('[role="toolbar"] button[aria-label^="復原"]').attributes('disabled')).toBeDefined()
  })

  it('右鍵選單裡也有，用鍵盤的人按得到；選了別的地方、做了別的事就沒有了', async () => {
    await stock()
    const plain = ['依 B 欄由小到大排序', '依 B 欄由大到小排序']
    expect(await menu(2, 2)).toEqual(plain)
    await choose(plain[1])
    expect(shown()).toEqual([HEAD, NUT, SCREW, WASHER])
    expect(await menu(2, 2)).toEqual([...plain, '第 1 列也要排'])
    await choose('第 1 列也要排')
    expect(shown()).toEqual([HEAD, NUT, SCREW, WASHER])
    expect(tip()).toBe('第 1～4 列依 B 欄由大到小排好了')
    expect(await menu(2, 2)).toEqual([...plain, '第 1 列是標題'])
    await choose('第 1 列是標題')
    expect(tip()).toMatch(/第 1 列是標題，留在原位$/)

    await key('Escape')
    expect(await menu(3, 2)).toEqual(plain)
    await key('Escape')
    // 回到同一格還在；改了內容就不算剛排好的了
    expect(await menu(2, 2)).toEqual([...plain, '第 1 列也要排'])
    await key('Escape')
    await click(cell(2, 2).element)
    await key('Delete')
    expect(await menu(2, 2)).toEqual(plain)
  })

  it('換到別張工作表：剛才說的收起來，同一格的選單裡也沒有；換回來還有', async () => {
    await stock()
    api().addSheet()
    api().switchSheet(0)
    await click(cell(2, 2).element)
    await tool(UP)
    api().switchSheet(1)
    await settle()
    expect(tip()).toBe('')
    expect(await menu(2, 2)).toEqual(['依 B 欄由小到大排序', '依 B 欄由大到小排序'])
    await key('Escape')
    api().switchSheet(0)
    await settle()
    expect(await menu(2, 2)).toContain('第 1 列也要排')
  })

  it('外面換了資料：剛才說的收起來，選單裡也沒有了；把送出去的原樣傳回來的不算', async () => {
    await stock()
    await click(cell(2, 2).element)
    await tool(UP)
    await w.setProps({ modelValue: w.emitted('update:modelValue')!.at(-1)![0] })
    expect(tip()).toMatch(/由小到大排好了/)
    // 換成本來就照順序的：沒有動到，也就沒有可以復原的那一步
    await w.setProps({ modelValue: rows([HEAD, WASHER, NUT]) })
    expect(tip()).toBe('')
    await tool(UP)
    expect(tip()).toMatch(/本來就是/)
    await w.setProps({ modelValue: rows([SCREW, NUT, WASHER]) })
    expect([tip(), await menu(2, 2)]).toEqual(['', ['依 B 欄由小到大排序', '依 B 欄由大到小排序']])
  })
})
