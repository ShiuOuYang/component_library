import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'
import ChptModal from '@/components/library/ui/ChptModal.vue'
import { api, bar, cell, clear, click, head, heard, key, layOut, mouse, now, press, select, selected, show, start, tab, tabName, text, tip, tool, w } from '../shared/excelEditor'
import { settle } from '../shared/pressKey'

/**
 * 複製、剪下、貼上：框起來的地方、剪下的搬過去、整列插進別的列中間。
 * 公式怎麼改在 refRewrite.spec.ts，一塊格子怎麼放在 blocks.spec.ts
 */
beforeEach(() => {
  layOut()
  board = ''
})
afterEach(clear)

/** 系統剪貼簿裡的文字 */
let board = ''
async function native(kind: 'copy' | 'cut' | 'paste') {
  const clipboardData = { getData: () => board, setData: (type: string, value: string) => type === 'text/plain' && (board = value) }
  const event = Object.assign(new Event(kind, { bubbles: true, cancelable: true }), { clipboardData })
  now().dispatchEvent(event)
  await settle()
  return event.defaultPrevented
}
/** 選好一塊，複製或剪下 */
async function take(kind: 'copy' | 'cut', from: [number, number], to = from) {
  await select(from, to)
  await native(kind)
}
async function pasteAt(r: number, c: number) {
  await click(cell(r, c).element)
  await native('paste')
}

const NAMES = ['上', '右', '下', '左']
/** 虛線框：每一格畫了哪幾邊，例如 `B2 上左` */
const marks = () =>
  w.findAll<HTMLElement>('.cell-mark').map(({ element }) => {
    const sides = element.style.getPropertyValue('--mark').split(',')
    return `${element.dataset.rc} ${NAMES.filter((_, i) => sides[i] !== '0 0').join('')}`
  })
/** 一列從左到右 */
const row = (r: number, cols = 4) => Array.from({ length: cols }, (_, i) => text(r, i + 1)).join('|')
/** 一格打的內容 */
async function raw(r: number, c: number) {
  await click(cell(r, c).element)
  return bar().element.value
}
const emits = () => w.emitted('update:modelValue')?.length ?? 0
const isOff = (el: Element) => el.matches('[aria-disabled="true"], :disabled')

const menuItems = () => [...document.querySelectorAll<HTMLButtonElement>('[role="menu"] button')]
const nameOf = (el: Element) => el.querySelector('.truncate')!.textContent!
/** 在這裡按右鍵，傳回「插入剪下的…」「插入複製的…」那一項；沒有的是 undefined */
async function insertion(el: Element) {
  await press(el, { button: 2 })
  mouse('contextmenu', el, { button: 2 })
  await settle()
  return menuItems().find((item) => /插入(剪下|複製)的/.test(nameOf(item)))
}
async function insertAt(el: Element) {
  const item = await insertion(el)
  item!.click()
  await settle()
  return nameOf(item!)
}

describe('剪下', () => {
  const SHEET = { modelValue: [{ A: 10, B: '=A1*2', D: '=B1' }, { A: 20 }] }

  it('貼上之前原本的還在，框起來；貼上是搬過去，公式不變，指向它的跟著過去。復原一次就回來', async () => {
    await show(SHEET)
    vi.useFakeTimers()
    await take('cut', [1, 2])
    vi.advanceTimersByTime(100)
    expect([row(1), marks(), heard(), emits()]).toEqual(['10|20||20', ['1,2 上右下左'], '已剪下 B1，貼上時搬過去', 0])
    await pasteAt(5, 3)
    vi.advanceTimersByTime(100)
    expect([row(1), row(5), marks(), heard(), emits(), selected()]).toEqual(['10|||20', '||20|', [], '搬到 C5', 1, 'C5'])
    vi.useRealTimers()
    expect([await raw(5, 3), await raw(1, 4)]).toEqual(['=A1*2', '=C5'])

    // 回來之後還是剪下的：可以貼到別的地方
    await key('Ctrl+z')
    expect([row(1), row(5), marks()]).toEqual(['10|20||20', '|||', ['1,2 上右下左']])
    await pasteAt(6, 1)
    expect([row(1), row(6), await raw(1, 4)]).toEqual(['10|||20', '20|||', '=A6'])
  })

  it('搬過去之後再貼一次，是複製', async () => {
    await show(SHEET)
    await take('cut', [1, 2])
    await pasteAt(5, 3)
    await pasteAt(6, 2)
    expect([row(5), row(6), await raw(6, 2)]).toEqual(['||20|', '|0||', '=A6*2'])
  })

  it('按 Esc 不剪了：內容還在，之後貼上是複製', async () => {
    await show(SHEET)
    vi.useFakeTimers()
    await take('cut', [1, 1], [1, 2])
    expect(marks()).toEqual(['1,1 上下左', '1,2 上右下'])
    vi.advanceTimersByTime(100)
    expect(await key('Escape')).toBe(true)
    vi.advanceTimersByTime(100)
    expect([row(1), marks(), heard()]).toEqual(['10|20||20', [], '取消剪下'])
    await pasteAt(5, 1)
    expect([row(1), row(5)]).toEqual(['10|20||20', '10|20||'])
  })

  it('剛剪下就按復原：只是不剪了，上一次改的還在。沒有改過別的，復原的按鈕也按得下去', async () => {
    await show(SHEET)
    const cannotUndo = () => isOff(w.get('[role="toolbar"] button[aria-label^="復原"]').element)
    expect(cannotUndo()).toBe(true)
    await take('cut', [2, 1])
    expect(cannotUndo()).toBe(false)
    await tool('復原')
    expect([marks(), row(2), cannotUndo()]).toEqual([[], '20|||', true])

    await start(3, 1, '30')
    await key('Enter')
    await take('cut', [2, 1])
    const before = emits()
    await key('Ctrl+z')
    expect([marks(), row(3), emits()]).toEqual([[], '30|||', before])
    await key('Ctrl+z')
    expect(row(3)).toBe('|||')
  })

  it('剪下之後做了別的：框還在，插入一列就跟著往下，貼上搬的是現在的', async () => {
    await show(SHEET)
    await take('cut', [1, 2])
    await start(1, 1, '50')
    await key('Enter')
    expect([row(1), marks()]).toEqual(['50|100||100', ['1,2 上右下左']])
    await click(cell(1, 1).element)
    await tool('上方插入列')
    expect([row(2), marks()]).toEqual(['50|100||100', ['2,2 上右下左']])
    await pasteAt(5, 1)
    expect([row(2), row(5), await raw(5, 1), await raw(2, 4)]).toEqual(['50|||100', '100|||', '=A2*2', '=A5'])
  })

  it('剪下之後做了別的才按復原：復原的是那一步，還是剪下的', async () => {
    await show(SHEET)
    await take('cut', [2, 1])
    await start(3, 1, '30')
    await key('Enter', 'Ctrl+z')
    expect([row(3), marks()]).toEqual(['|||', ['2,1 上右下左']])
    await pasteAt(5, 1)
    expect([row(2), row(5)]).toEqual(['|||', '20|||'])
  })

  it('那幾格自己改過就不剪了，貼上的是剪下當時的', async () => {
    await show(SHEET)
    await take('cut', [2, 1])
    await start(2, 1, '99')
    await key('Enter')
    expect(marks()).toEqual([])
    await pasteAt(5, 1)
    expect([row(2), row(5)]).toEqual(['99|||', '20|||'])
  })

  it('貼回原本的地方：沒有要搬', async () => {
    await show(SHEET)
    await take('cut', [1, 1], [1, 2])
    await native('paste')
    expect([row(1), marks(), emits()]).toEqual(['10|20||20', [], 0])
    // 只貼上值的：在原本的地方換成結果
    await take('cut', [1, 2])
    await key('Ctrl+Shift+v')
    await native('paste')
    expect([await raw(1, 2), await raw(1, 4)]).toEqual(['20', '=B1'])
  })

  it('貼到別張工作表：框只在原本那張看得到', async () => {
    await show(SHEET)
    await take('cut', [1, 2])
    api().addSheet()
    await settle()
    expect([tabName(), marks()]).toEqual(['Sheet2', []])
    await click(tab(0).element)
    expect(marks()).toEqual(['1,2 上右下左'])
    await click(tab(1).element)
    await pasteAt(3, 3)
    expect(await raw(3, 3)).toBe('=Sheet1!A1*2')
    await click(tab(0).element)
    expect([marks(), row(1), await raw(1, 4)]).toEqual([[], '10|||20', '=Sheet2!C3'])
    // 貼到同一個位置，也是搬到另一張
    await take('cut', [2, 1])
    await click(tab(1).element)
    await pasteAt(2, 1)
    expect(text(2, 1)).toBe('20')
    await click(tab(0).element)
    expect(row(2)).toBe('|||')
  })

  it('從 Excel 複製了別的：剪下的不算了，貼上的是新的', async () => {
    await show(SHEET)
    await take('cut', [2, 1])
    board = '甲\t乙'
    await pasteAt(5, 1)
    expect([row(2), row(5), marks()]).toEqual(['20|||', '甲|乙||', []])
  })

  it('外面換了資料：框收起來', async () => {
    await show(SHEET)
    await take('cut', [2, 1])
    await w.setProps({ modelValue: [{ A: 1 }, { A: 2 }] })
    expect(marks()).toEqual([])
    await pasteAt(5, 1)
    expect([row(2), row(5)]).toEqual(['2|||', '20|||'])
  })

  it('來源那一張刪掉了：貼上的是剪下當時的', async () => {
    await show(SHEET)
    await take('cut', [2, 1])
    api().addSheet()
    await settle()
    api().removeSheet(0)
    await settle()
    await pasteAt(1, 1)
    expect([row(1), marks()]).toEqual(['20|||', []])
  })

  it('整欄：框到最下面；寬度跟著過去，指向整欄的公式也是', async () => {
    await show({ modelValue: [{ A: 1, B: 2, D: '=SUM(B:B)' }, { A: 3, B: 4 }], rowCount: 4 })
    await click(head('col', 2).element)
    await native('cut')
    expect(marks()).toEqual(['1,2 上右左', '2,2 右左', '3,2 右左', '4,2 右下左'])
    await click(head('col', 5).element)
    await native('paste')
    expect([row(1, 5), row(2, 5), selected(), await raw(1, 4)]).toEqual(['1|||6|2', '3||||4', 'E1:E4', '=SUM(E:E)'])
  })

  it('唯讀：剪不下來，複製得到', async () => {
    await show({ ...SHEET, editable: false })
    await select([1, 1], [1, 1])
    expect([await native('cut'), marks(), board]).toEqual([false, [], ''])
    expect([await native('copy'), marks(), board]).toEqual([true, ['1,1 上右下左'], '10\r\n'])
  })
})

describe('複製', () => {
  it('框起來；貼上之後還在，可以接著貼。改了別的就收起來，還是貼得上', async () => {
    await show()
    vi.useFakeTimers()
    await take('copy', [2, 1], [3, 2])
    vi.advanceTimersByTime(100)
    const FRAME = ['2,1 上左', '2,2 上右', '3,1 下左', '3,2 右下']
    expect([marks(), heard()]).toEqual([FRAME, '已複製 A2:B3'])
    await pasteAt(5, 1)
    vi.advanceTimersByTime(100)
    expect([marks(), heard(), row(5), row(6)]).toEqual([FRAME, '貼到 A5:B6', '2|20||', '3|30||'])
    vi.useRealTimers()
    await pasteAt(5, 3)
    expect([marks(), row(5)]).toEqual([FRAME, '2|20|2|20'])
    await start(8, 1, 'x')
    await key('Enter')
    expect(marks()).toEqual([])
    await pasteAt(7, 1)
    expect([marks(), row(7)]).toEqual([[], '2|20||'])
  })

  it('貼到的地方蓋到原本那幾格：框收起來', async () => {
    await show()
    await take('copy', [1, 1], [2, 1])
    await pasteAt(2, 1)
    expect([marks(), [1, 2, 3, 4].map((r) => text(r, 1))]).toEqual([[], ['1', '1', '2', '4']])
    // 別張表的同一個位置不算
    api().addSheet()
    await settle()
    await click(tab(0).element)
    await take('copy', [1, 1])
    await click(tab(1).element)
    await pasteAt(1, 1)
    await click(tab(0).element)
    expect(marks()).toEqual(['1,1 上右下左'])
  })

  it('復原：再上一步的改掉，框收起來', async () => {
    await show()
    await start(5, 1, 'x')
    await key('Enter')
    await take('copy', [1, 1])
    await key('Ctrl+z')
    expect([marks(), text(5, 1)]).toEqual([[], ''])
  })

  it('合併的格子、公式用到的格子：框照畫面上的樣子', async () => {
    await show()
    await select([2, 1], [3, 1])
    await tool('合併儲存格')
    await take('copy', [2, 1], [3, 2])
    expect(marks()).toEqual(['2,1 上下左', '2,2 上右', '3,2 右下'])
    // 打公式的時候用到的也框起來，兩種都看得到
    await start(6, 1, '=A2+B3')
    expect([marks(), w.findAll('.cell-ref').length]).toEqual([['2,1 上下左', '2,2 上右', '3,2 右下'], 2])
  })

  it('按 Esc：先收框，再按一次才是離開表格；在對話框裡也是', async () => {
    await show()
    const closed = vi.fn()
    const dialog = mount(() => h(ChptModal, { modelValue: true, 'onUpdate:modelValue': closed }, () => h(ChptExcelEditor, { modelValue: [{ A: 1 }], rowCount: 4, colCount: 4 })), { attachTo: document.body })
    await settle()
    const inside = document.querySelector('[role="dialog"]')!
    await click(inside.querySelector('[data-rc="1,1"]')!)
    await native('copy')
    const seen = () => [inside.querySelectorAll('.cell-mark').length, inside.querySelector('.excel-leave')?.textContent ?? '', closed.mock.calls.length]
    expect(seen()).toEqual([1, '', 0])
    await key('Escape')
    expect(seen()).toEqual([0, '', 0])
    await key('Escape')
    expect(seen()).toEqual([0, expect.stringContaining('Tab'), 0])
    await key('Escape')
    expect(closed).toHaveBeenCalledTimes(1)
    dialog.unmount()
  })

  it('按 Esc：上一句話也一起收起來', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await show()
    await take('copy', [1, 1])
    window.dispatchEvent(new Event('blur'))
    await tool('貼上')
    expect([tip(), marks()]).toEqual([expect.stringContaining('Ctrl+V'), ['1,1 上右下左']])
    await key('Escape')
    expect([tip(), marks()]).toEqual(['', []])
  })

  it('用工具列剪下、貼上：也是搬過去', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await show()
    await click(cell(1, 1).element)
    await tool('剪下')
    await click(cell(6, 1).element)
    await tool('貼上')
    expect([text(1, 1), text(6, 1), marks()]).toEqual(['', '1', []])
  })

  it('用鍵盤按工具列的「剪下」，焦點還在按鈕上，按 Esc 也取消', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await show()
    await click(cell(1, 1).element)
    const button = w.get<HTMLButtonElement>('[role="toolbar"] button[aria-label^="剪下"]').element
    button.focus()
    button.click()
    await settle()
    expect(marks()).toEqual(['1,1 上右下左'])
    expect([await key('Escape'), marks(), now()]).toEqual([true, [], button])
    // 沒有框的時候不關它的事
    expect(await key('Escape')).toBe(false)
  })
})

describe('貼到合併的格子', () => {
  it('貼上兩格：拆開，看得到兩個數字；一格的還是合併', async () => {
    await show({ modelValue: [{ A: '甲', C: '=SUM(A1:B1)' }, { A: 1, B: 2 }] })
    await select([1, 1], [1, 2])
    await tool('合併儲存格')
    await take('copy', [2, 1], [2, 2])
    await pasteAt(1, 1)
    expect([row(1), cell(1, 1).attributes('colspan')]).toEqual(['1|2|3|', undefined])
    await key('Ctrl+z')
    expect([cell(1, 1).text(), cell(1, 1).attributes('colspan')]).toEqual(['甲', '2'])
    board = '7'
    await native('paste')
    expect([cell(1, 1).text(), text(1, 3), cell(1, 1).attributes('colspan')]).toEqual(['7', '7', '2'])
    board = '7\t8'
    await native('paste')
    expect([row(1), cell(1, 1).attributes('colspan')]).toEqual(['7|8|15|', undefined])
  })

  it('選到的是一個合併的格子，算一格：上下兩格只貼到它那一欄', async () => {
    await show()
    await select([5, 3], [5, 4])
    await tool('合併儲存格')
    await take('copy', [1, 1], [2, 1])
    await pasteAt(5, 3)
    expect([row(5), row(6), selected()]).toEqual(['||1|', '||2|', 'C5:C6'])
  })

  it('複製合併的，貼到一格上：也合併', async () => {
    await show()
    await select([1, 1], [2, 2])
    await tool('合併儲存格')
    await native('copy')
    await pasteAt(5, 3)
    expect([cell(5, 3).attributes('colspan'), cell(5, 3).attributes('rowspan'), text(5, 3), selected()]).toEqual(['2', '2', '1', 'C5:D6'])
  })
})

describe('插入複製、剪下的整列、整欄', () => {
  const LIST = { modelValue: [{ A: '品名', B: '數量' }, { A: 'A', B: 1 }, { A: 'B', B: 2 }, { A: 'C', B: 3 }, { A: '合計', B: '=SUM(B2:B4)' }] }
  const names = (rows = 7) => Array.from({ length: rows }, (_, i) => text(i + 1, 1)).join(',')
  const takeRow = async (kind: 'copy' | 'cut', r: number, to = r) => {
    await click(head('row', r).element)
    if (to !== r) await click(head('row', to).element, { shiftKey: true })
    await native(kind)
  }

  it('剪下的列插到別的列上面：原本的拿掉，合計照舊；選起來，復原一次就回來', async () => {
    await show(LIST)
    vi.useFakeTimers()
    await takeRow('cut', 4)
    vi.advanceTimersByTime(100)
    expect(await insertAt(head('row', 2).element)).toBe('在上方插入剪下的 1 列')
    vi.advanceTimersByTime(100)
    expect([names(), text(5, 2), marks(), selected(), heard(), emits()]).toEqual(['品名,C,A,B,合計,,', '6', [], 'A2:F2', '搬到 A2:F2', 1])
    vi.useRealTimers()
    expect(await raw(5, 2)).toBe('=SUM(B2:B4)')
    await key('Ctrl+z')
    expect([names(), marks().length]).toEqual(['品名,A,B,C,合計,,', 6])
    // 往下搬：插到合計上面
    await takeRow('cut', 2, 3)
    await insertAt(cell(5, 1).element)
    expect([names(), text(5, 2), selected()]).toEqual(['品名,C,A,B,合計,,', '6', 'A3:F4'])
  })

  it('插在自己旁邊等於沒有動，不能按；只剪下幾格的沒有這一項', async () => {
    await show(LIST)
    await takeRow('cut', 3)
    const off = async (r: number) => isOff((await insertion(head('row', r).element))!)
    expect([await off(2), await off(3), await off(4), await off(5)]).toEqual([false, true, true, false])
    expect(await insertion(head('col', 1).element)).toBeUndefined()
    await take('cut', [3, 1], [3, 2])
    expect(await insertion(head('row', 5).element)).toBeUndefined()
    await key('Escape')
    expect(await insertion(cell(6, 3).element)).toBeUndefined()
    await key('Escape')
    // 全選的也沒有
    await key('Ctrl+a')
    await native('copy')
    expect(await insertion(cell(3, 1).element)).toBeUndefined()
    await key('Escape')
    await click(cell(6, 3).element)
    expect(await insertion(cell(6, 3).element)).toBeUndefined()
  })

  it('剪下之後上面多了一列：插進來的還是剪下的那一列', async () => {
    await show(LIST)
    await takeRow('cut', 4)
    await click(cell(1, 1).element)
    await tool('上方插入列')
    expect(names()).toBe(',品名,A,B,C,合計,')
    await insertAt(head('row', 3).element)
    expect([names(), text(6, 2)]).toEqual([',品名,C,A,B,合計,', '6'])
  })

  it('來源那一張刪掉了：沒有這一項；打開選單之後變成唯讀，按了沒有作用', async () => {
    await show(LIST)
    await takeRow('cut', 2)
    const item = await insertion(head('row', 4).element)
    await w.setProps({ editable: false })
    item!.click()
    await settle()
    expect([names(), emits()]).toEqual(['品名,A,B,C,合計,,', 0])
    await w.setProps({ editable: true })
    api().addSheet()
    await settle()
    api().removeSheet(0)
    await settle()
    expect(await insertion(head('row', 1).element)).toBeUndefined()
  })

  it('複製的列可以一直插；插在自己中間不行', async () => {
    await show(LIST)
    await takeRow('copy', 2, 3)
    await click(cell(6, 1).element)
    expect(isOff((await insertion(head('row', 3).element))!)).toBe(true)
    expect(await insertAt(head('row', 4).element)).toBe('在上方插入複製的 2 列')
    expect([names(8), text(7, 2), marks().length, selected()]).toEqual(['品名,A,B,A,B,C,合計,', '9', 12, 'A4:F5'])
    // 插在它上面：自己往下推，框跟著。插在第一筆上面的，合計不算（Excel 也是）
    await insertAt(head('row', 2).element)
    expect([names(10), text(9, 2), marks().at(0)]).toEqual(['品名,A,B,A,B,A,B,C,合計,', '9', '4,1 上左'])
  })

  it('別的列剛好在合併的格子中間：插在它上面，合併的不會被撐開', async () => {
    await show(LIST)
    await select([3, 1], [4, 1])
    await tool('合併儲存格')
    await takeRow('copy', 2)
    await insertAt(cell(4, 2).element)
    expect([text(3, 1), text(4, 1), cell(4, 1).attributes('rowspan'), selected()]).toEqual(['A', 'B', '2', 'A3:F3'])
  })

  it('整欄；從別張工作表剪來的，那邊的拿掉', async () => {
    await show(LIST)
    await click(head('col', 2).element)
    await native('cut')
    expect(await insertAt(cell(3, 1).element)).toBe('在左邊插入剪下的 1 欄')
    expect([row(1, 3), row(5, 3), selected()]).toEqual(['數量|品名|', '6|合計|', 'A1:A8'])
    await takeRow('cut', 2)
    api().addSheet()
    await settle()
    // 同一列也可以：是另一張的
    await insertAt(cell(2, 1).element)
    expect([row(1, 2), row(2, 2)]).toEqual(['|', '1|A'])
    await click(tab(0).element)
    expect([row(2, 2), row(4, 2)]).toEqual(['2|B', '5|合計'])
  })
})
