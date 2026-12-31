import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'
import ChptContextMenu from '@/components/library/ui/ChptContextMenu.vue'
import { api, bar, cell, clear, click, head, heard, inBar, key, layOut, mouse, now, press, release, select, selected, show, start, tab, tabName, text, typed, w } from '../shared/excelEditor'
import { finger, HOLD, holdTimers } from '../shared/finger'
import { settle } from '../shared/pressKey'

/** 右鍵選單：格子、整欄整列、工作表分頁；鍵盤、手指也打得開。有哪些項目另外在 menus.spec.ts 測 */
beforeEach(layOut)
afterEach(() => {
  clear()
  Reflect.deleteProperty(navigator, 'clipboard')
  Reflect.deleteProperty(document, 'execCommand')
})

// ===== 選單 =====
const menu = () => document.querySelector<HTMLElement>('[role="menu"]')
const items = () => [...document.querySelectorAll<HTMLButtonElement>('[role="menu"] button')]
const nameOf = (el: Element) => el.querySelector('.truncate')!.textContent!
/** 選單的名稱（選到哪裡）；沒有打開是 null */
const opened = () => menu()?.getAttribute('aria-label') ?? null
/** 按右鍵。傳回瀏覽器會不會打開它自己的選單 */
async function right(el: Element, init: MouseEventInit = { button: 2 }): Promise<boolean> {
  await press(el, init)
  const event = mouse('contextmenu', el, init)
  await settle()
  return !event.defaultPrevented
}
/** 按選單裡的一項 */
async function choose(name: string) {
  const item = items().find((el) => nameOf(el) === name)
  if (!item) throw new Error(`沒有「${name}」，有的是 ${items().map(nameOf).join('、')}`)
  item.click()
  await settle()
}
/** 在 (r, c) 按右鍵，按一項 */
const pick = async (r: number, c: number, name: string) => {
  await right(cell(r, c).element)
  await choose(name)
}

// ===== 畫面上的 =====
/** 一欄從上到下，空的是 '' */
const column = (c: number, rows = 8) => Array.from({ length: rows }, (_, i) => text(i + 1, c)).join(',')
const size = () => [w.findAll('[data-head^="row,"]').length, w.findAll('[data-head^="col,"]').length]
const tabs = () => w.findAll('.sheet-tab').map((el) => el.text().replace('×', ''))
const tip = () => document.querySelector('[data-excel-tip]')?.textContent ?? null
const isBold = (r: number, c: number) => (cell(r, c).element as HTMLElement).style.fontWeight === 'bold'
/** 焦點在哪一格的輸入框，有沒有焦點框 */
const place = () => `${now().closest<HTMLElement>('[data-rc]')?.dataset.rc ?? now().className.split(' ')[0]}${w.find('.has-ring').exists() ? ' 有框' : ''}`

// ===== 系統剪貼簿 =====
const board = { text: '', html: '' }
/** https 的網站：寫得進去，讀得到（使用者不同意時讀不到） */
function secure({ canRead = true } = {}) {
  Object.assign(board, { text: '', html: '' })
  const value = {
    writeText: vi.fn(async (content: string) => void (board.text = content)),
    readText: vi.fn(async () => {
      if (!canRead) throw new Error('不准')
      return board.text
    }),
  }
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true })
  return value
}
/** 剪貼簿的事件：複製、剪下時把內容放進去，貼上時拿出來 */
async function native(kind: 'copy' | 'cut' | 'paste', el: Element = now()) {
  const clipboardData = { getData: () => board.text, setData: (type: string, value: string) => (board[type === 'text/html' ? 'html' : 'text'] = value) }
  el.dispatchEvent(Object.assign(new Event(kind, { bubbles: true, cancelable: true }), { clipboardData }))
  await settle()
}
/** http 的網站：沒有 navigator.clipboard，只能用舊方法寫，讀不到 */
function insecure() {
  Object.assign(board, { text: '', html: '' })
  document.execCommand = vi.fn((kind: string) => {
    void native(kind as 'copy')
    return true
  })
}
/** 從別的地方（Excel、網頁）複製了一段，回到這個視窗 */
function copiedElsewhere(content: string) {
  window.dispatchEvent(new Event('blur'))
  board.text = content
}

describe('打開', () => {
  it('按在選好的範圍裡，範圍留著；按在外面的先換過去。選單的名稱是選到哪裡', async () => {
    await show()
    await select([2, 2], [4, 3])
    expect(await right(cell(3, 3).element)).toBe(false)
    expect([opened(), selected()]).toEqual(['B2:C4', 'B2:C4'])
    // 上下左右都算外面
    for (const [r, c, name] of [[1, 3, 'C1'], [5, 3, 'C5'], [3, 1, 'A3'], [3, 4, 'D3']] as const) {
      await select([2, 2], [4, 3])
      await right(cell(r, c).element)
      expect([opened(), selected()]).toEqual([name, name])
    }
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1)
  })

  it('標題上：整欄、整列；選好幾整欄的，按在裡面就是那幾欄。左上角是整張表', async () => {
    await show()
    await right(head('col', 2).element)
    expect(opened()).toBe('B1:B8')
    await right(head('row', 3).element)
    expect(opened()).toBe('A3:F3')
    await click(head('col', 2).element)
    await click(head('col', 4).element, { shiftKey: true })
    await right(head('col', 3).element)
    expect(opened()).toBe('B1:D8')
    await right(head('col', 5).element)
    expect(opened()).toBe('E1:E8')
    await right(w.get('.grid-corner').element)
    expect(opened()).toBe('A1:F8')
    expect(items().map(nameOf)).not.toContain('在上方插入 8 列')
  })

  it('空白的地方不打開；關掉 contextMenu 的照瀏覽器的，選取照舊', async () => {
    await show()
    await select([2, 2], [4, 3])
    await right(w.get('.excel-grid').element)
    expect([opened(), selected()]).toEqual([null, 'B2:C4'])
    await w.setProps({ contextMenu: false })
    expect(await right(cell(3, 3).element)).toBe(true)
    expect([opened(), selected()]).toEqual([null, 'B2:C4'])
    expect(await right(cell(6, 1).element)).toBe(true)
    expect([opened(), selected()]).toEqual([null, 'A6'])
    expect(await right(tab(0).get('button').element)).toBe(true)
    expect(opened()).toBeNull()
    expect([await key('Shift+F10'), opened()]).toEqual([false, null])
  })

  it('外面包一層自己的選單：contextMenu 關掉的開外面那個，選取照舊；沒關的只開編輯器的', async () => {
    for (const [contextMenu, names] of [[false, ['自己的']], [undefined, ['A2']]] as const) {
      const own = mount(() => h(ChptContextMenu, { items: [{ key: 'mine', label: '自己的項目' }], label: '自己的' }, () => h(ChptExcelEditor, { modelValue: [{ A: 1 }], rowCount: 4, colCount: 3, contextMenu })), { attachTo: document.body })
      await settle()
      const target = own.get('[data-rc="2,1"]').element
      const shown = () => [...document.querySelectorAll('[role="menu"]')].map((el) => el.getAttribute('aria-label'))
      expect([await right(target), shown()]).toEqual([false, names])
      expect(own.get<HTMLInputElement>('[data-name-box]').element.value).toBe('A2')
      await key('Escape')
      expect(shown()).toEqual([])
      expect([await key('Shift+F10'), shown()]).toEqual([true, names])
      own.unmount()
    }
    // 測完會卸載 show() 掛上去的
    await show()
  })

  it('螢幕閱讀器打開的只有 contextmenu，沒有先按下滑鼠：也先換到那一格', async () => {
    await show()
    await click(cell(2, 2).element)
    mouse('contextmenu', cell(5, 1).element)
    await settle()
    expect([opened(), selected()]).toEqual(['A5', 'A5'])
  })

  it('選單開著時變成唯讀：選了也不會改到', async () => {
    await show()
    await click(cell(1, 1).element)
    await key('Ctrl+b')
    await right(cell(1, 1).element)
    await w.setProps({ editable: false })
    await choose('清除格式')
    expect(isBold(1, 1)).toBe(true)
  })

  it('正在打字的地方是瀏覽器自己的選單（貼上、拼字）；在別格按右鍵，打到一半的先收下', async () => {
    await show()
    await start(5, 1, '12')
    expect(await right(now())).toBe(true)
    expect([opened(), typed()]).toEqual([null, '5,1 12|'])
    await right(cell(2, 2).element)
    expect([opened(), typed(), text(5, 1)]).toEqual(['B2', '', '12'])
  })

  it('公式還在等位址：按右鍵沒有作用，接著打', async () => {
    await show()
    await start(6, 4, '=1+')
    for (const el of [cell(1, 1).element, head('col', 2).element, w.get('.grid-corner').element]) {
      expect(await right(el)).toBe(false)
      expect([opened(), typed(), selected()]).toEqual([null, '6,4 =1+|', 'D6'])
    }
    expect(await right(tab(0).get('button').element)).toBe(false)
    expect([opened(), typed()]).toEqual([null, '6,4 =1+|'])
    await inBar(6, 4, '=2+')
    await right(cell(1, 1).element)
    expect([opened(), typed()]).toEqual([null, '公式列 =2+|'])
    // 公式列自己的右鍵是瀏覽器的，點到哪裡游標就在哪裡
    expect(mouse('mousedown', bar().element, { button: 2 }).defaultPrevented).toBe(false)
    expect(mouse('contextmenu', bar().element, { button: 2 }).defaultPrevented).toBe(false)
    // 不用等位址的：先收下，再打開
    await key('Escape')
    await start(6, 5, '=1+2')
    await right(cell(1, 1).element)
    expect([opened(), text(6, 5)]).toEqual(['A1', '3'])
  })

  it('Mac 按著 Ctrl 點一下就是右鍵；Windows 上不是', async () => {
    await show()
    await select([2, 2], [4, 3])
    await press(cell(3, 3).element, { ctrlKey: true })
    await release()
    expect(selected()).toBe('C3')
    vi.stubGlobal('navigator', { ...navigator, platform: 'MacIntel' })
    await select([2, 2], [4, 3])
    await right(cell(3, 3).element, { button: 0, ctrlKey: true })
    expect([opened(), selected()]).toEqual(['B2:C4', 'B2:C4'])
    // 沒有開始拖
    mouse('mousemove', document.body, { clientX: 500, clientY: 600 })
    await settle()
    expect(selected()).toBe('B2:C4')
    await right(head('col', 5).element, { button: 0, ctrlKey: true })
    expect(opened()).toBe('E1:E8')
    await key('Escape', 'Shift+ArrowLeft', 'Shift+ArrowLeft')
    await right(head('col', 4).element, { button: 0, ctrlKey: true })
    expect([opened(), selected()]).toEqual(['C1:E8', 'C1:E8'])
  })

  it('唯讀：複製、凍結；工作表分頁照瀏覽器的', async () => {
    await show({ editable: false })
    await right(cell(2, 2).element)
    expect(items().map(nameOf)).toEqual(['複製', '凍結上面 1 列、左邊 1 欄'])
    expect(await right(tab(0).get('button').element)).toBe(true)
  })
})

describe('列、欄、內容', () => {
  it('插入、刪除：選幾列就幾列，公式跟著走，復原得回來', async () => {
    await show()
    await start(6, 1, '=SUM(A1:A4)')
    await key('Enter')
    await select([2, 1], [3, 1])
    await pick(2, 1, '在上方插入 2 列')
    expect([column(1), selected()]).toEqual(['1,,,2,3,4,,10', 'A2:A3'])
    api().undo()
    await nextTick()
    expect(column(1)).toBe('1,2,3,4,,10,,')
    await click(cell(3, 1).element)
    await pick(3, 1, '刪除第 3 列')
    expect([column(1), selected()]).toEqual(['1,2,4,,7,,,', 'A3'])
    await pick(1, 1, '在左邊插入 1 欄')
    expect([column(1), column(2)]).toEqual([',,,,,,,', '1,2,4,,7,,,'])
    await pick(1, 1, '刪除 A 欄')
    expect(column(1)).toBe('1,2,4,,7,,,')
  })

  it('整列：插在下面，新的選起來；已經是最後一列的，表格跟著變大', async () => {
    await show()
    await click(head('row', 2).element)
    await click(head('row', 3).element, { shiftKey: true })
    await right(head('row', 3).element)
    await choose('在下方插入 2 列')
    expect([column(1), selected(), size()]).toEqual(['1,2,3,,,4,,', 'A4:F5', [8, 6]])
    await right(head('row', 8).element)
    await choose('在下方插入 1 列')
    // 比 rowCount 多的時候，最後面一直有一列空的
    expect([selected(), size()]).toEqual(['A9:F9', [10, 6]])
    api().undo()
    await nextTick()
    expect(size()).toEqual([8, 6])
  })

  it('資料比 rowCount 多時插在中間：下面的都還在', async () => {
    await show({ modelValue: Array.from({ length: 12 }, (_, i) => ({ A: i + 1 })) })
    await right(head('row', 2).element)
    await choose('在下方插入 1 列')
    expect(column(1, 14)).toBe('1,2,,3,4,5,6,7,8,9,10,11,12,')
  })

  it('整欄：插在右邊；最後一欄也可以', async () => {
    await show()
    await right(head('col', 1).element)
    await choose('在右邊插入 1 欄')
    expect([column(1), column(2), column(3), selected()]).toEqual(['1,2,3,4,,,,', ',,,,,,,', '10,20,30,40,,,,', 'B1:B8'])
    await click(head('col', 5).element)
    await click(head('col', 6).element, { shiftKey: true })
    await right(head('col', 6).element)
    await choose('在右邊插入 2 欄')
    expect([selected(), size()]).toEqual(['G1:H8', [8, 8]])
  })

  it('清除內容留著格式，清除格式留著內容；都可以復原', async () => {
    await show()
    await select([1, 1], [2, 1])
    await key('Ctrl+b')
    expect([isBold(1, 1), isBold(2, 1)]).toEqual([true, true])
    const sent = () => w.emitted('update:modelValue')!.length
    const before = sent()
    await pick(2, 1, '清除格式')
    expect([isBold(1, 1), isBold(2, 1), column(1)]).toEqual([false, false, '1,2,3,4,,,,'])
    // 跟設粗體一樣，外面知道有改過
    expect(sent()).toBe(before + 1)
    api().undo()
    await nextTick()
    expect(isBold(1, 1)).toBe(true)
    await pick(2, 1, '清除內容')
    expect(column(1)).toBe(',,3,4,,,,')
    await start(1, 1, '9')
    await key('Enter')
    expect(isBold(1, 1)).toBe(true)
  })

  it('合併、取消合併', async () => {
    await show()
    await select([5, 1], [6, 2])
    await pick(5, 1, '合併儲存格')
    expect([cell(5, 1).attributes('rowspan'), cell(5, 1).attributes('colspan')]).toEqual(['2', '2'])
    await pick(5, 1, '取消合併')
    expect(cell(5, 1).attributes('rowspan')).toBeUndefined()
  })

  it('照內容的寬度：調過的才有得按，按在標題上的管選到的那幾欄', async () => {
    await show()
    await click(cell(1, 2).element)
    await key('Alt+Shift+ArrowRight')
    const width = () => (head('col', 2).element as HTMLElement).style.width
    expect(width()).not.toBe('80px')
    await click(head('col', 1).element)
    await click(head('col', 2).element, { shiftKey: true })
    await right(head('col', 1).element)
    await choose('欄寬照內容')
    expect(width()).toBe('80px')
    await right(head('col', 2).element)
    expect(items().find((el) => nameOf(el) === '欄寬照內容')!.getAttribute('aria-disabled')).toBe('true')
    await right(head('row', 2).element)
    expect(items().find((el) => nameOf(el) === '列高照內容')!.getAttribute('aria-disabled')).toBe('true')
  })

  it('凍結：按在格子上的是上面、左邊，按在標題上的包括那一欄，另一邊不動', async () => {
    await show()
    const lines = () => ['right', 'bottom'].map((side) => w.findAll(`th.freeze-${side}[data-head]`).map((el) => el.attributes('data-head')).join(' '))
    await pick(3, 2, '凍結上面 2 列、左邊 1 欄')
    expect(lines()).toEqual(['col,1', 'row,2'])
    await right(head('col', 3).element)
    await choose('凍結到 C 欄')
    expect(lines()).toEqual(['col,3', 'row,2'])
    await right(head('row', 1).element)
    await choose('凍結到第 1 列')
    expect(lines()).toEqual(['col,3', 'row,1'])
    await pick(8, 6, '取消凍結')
    expect(lines()).toEqual(['', ''])
  })
})

describe('剪貼簿', () => {
  /** C1 = B1 × 2，C2 是日期（算出來的，格子沒有設格式） */
  async function sheet() {
    await show({ modelValue: [{ A: 1, B: 10 }, { A: 2, B: 20 }, { A: 3, B: 30 }] })
    await start(1, 3, '=B1*2')
    await key('Enter')
    await start(2, 3, '=DATE(2026,12,30)')
    await key('Enter')
  }
  const formula = async (r: number, c: number) => {
    await click(cell(r, c).element)
    return bar().element.value
  }

  it('複製、貼上：公式、格式一起；只貼上值：算好的結果', async () => {
    const { writeText } = secure()
    await sheet()
    await select([1, 3], [2, 3])
    await pick(1, 3, '複製')
    expect(writeText).toHaveBeenCalledWith('20\r\n2026-12-30\r\n')
    await pick(3, 3, '貼上')
    expect([selected(), text(3, 3), text(4, 3)]).toEqual(['C3:C4', '60', '2026-12-30'])
    expect(await formula(3, 3)).toBe('=B3*2')
    await pick(5, 3, '只貼上值')
    expect([selected(), text(5, 3), text(6, 3)]).toEqual(['C5:C6', '20', '2026-12-30'])
    expect(await formula(5, 3)).toBe('20')
    // 日期是真的日期：可以算
    await start(7, 3, '=YEAR(C6)')
    await key('Enter')
    expect(text(7, 3)).toBe('2026')
  })

  it('工具列的「複製」「貼上」也是公式、格式一起', async () => {
    secure()
    await sheet()
    const tool = async (name: string) => {
      await w.get(`[role="toolbar"] button[aria-label^="${name}"]`).trigger('click')
      await settle()
    }
    await click(cell(1, 3).element)
    await tool('粗體')
    await tool('複製')
    await click(cell(3, 3).element)
    await tool('貼上')
    expect([await formula(3, 3), text(3, 3), isBold(3, 3)]).toEqual(['=B3*2', '60', true])
  })

  it('只貼上值：是複製當時的結果，後來改了不影響；剪下的搬過去的也是值', async () => {
    secure()
    await sheet()
    await pick(1, 3, '複製')
    await start(1, 2, '99')
    await key('Enter')
    expect(text(1, 3)).toBe('198')
    await pick(6, 1, '只貼上值')
    expect(text(6, 1)).toBe('20')
    await pick(1, 3, '剪下')
    expect(text(1, 3)).toBe('198')
    await pick(7, 1, '只貼上值')
    expect([text(7, 1), bar().element.value, text(1, 3)]).toEqual(['198', '198', ''])
  })

  it('只貼上值：貼到的那一格原本的格式留著；一格貼到整塊，每一格都是', async () => {
    secure()
    await sheet()
    await click(cell(5, 1).element)
    await key('Ctrl+b')
    await pick(1, 3, '複製')
    await select([5, 1], [6, 2])
    await pick(5, 1, '只貼上值')
    expect([text(5, 1), text(5, 2), text(6, 1), text(6, 2)]).toEqual(['20', '20', '20', '20'])
    expect(isBold(5, 1)).toBe(true)
    api().undo()
    await nextTick()
    expect([text(5, 1), text(6, 2)]).toEqual(['', ''])
  })

  it('只貼上值：日期的格式跟著走（自己選的也是），金額、百分比的照貼到的那一格', async () => {
    secure()
    await sheet()
    await start(3, 3, '=C2+1')
    await key('Enter')
    for (const [r, numFmt] of [[1, '#,##0.00'], [3, 'yyyy-mm-dd']] as const) {
      await click(cell(r, 3).element)
      await w.get('select').setValue(numFmt)
    }
    expect([text(1, 3), text(3, 3)]).toEqual(['20.00', '2026-12-31'])
    for (const [r, to] of [[1, 5], [3, 6]] as const) {
      await pick(r, 3, '複製')
      await pick(to, 3, '只貼上值')
    }
    expect([text(5, 3), text(6, 3)]).toEqual(['20', '2026-12-31'])
  })

  it('從 Excel 複製來的：照貼；剪貼簿裡沒有文字的，什麼都不動', async () => {
    secure()
    await sheet()
    await pick(1, 3, '複製')
    copiedElsewhere('甲\t7\r\n乙\t8\r\n')
    await pick(5, 1, '貼上')
    expect([selected(), text(5, 1), text(5, 2), text(6, 1), text(6, 2)]).toEqual(['A5:B6', '甲', '7', '乙', '8'])
    // 複製了一張圖片
    copiedElsewhere('')
    await pick(7, 1, '貼上')
    expect(text(7, 1)).toBe('')
  })

  it('Ctrl + Shift + V 只貼上值，Ctrl + V 照舊', async () => {
    secure()
    await sheet()
    await click(cell(1, 3).element)
    await native('copy')
    const paste = async (r: number, ...keys: string[]) => {
      await click(cell(r, 3).element)
      await key(...keys)
      await native('paste')
      return bar().element.value
    }
    expect(await paste(4, 'Ctrl+Shift+V')).toBe('20')
    expect(await paste(5, 'Ctrl+v')).toBe('=B5*2')
    // 按過別的就不算了
    expect(await paste(6, 'Ctrl+Shift+V', 'ArrowDown', 'ArrowUp', 'Ctrl+v')).toBe('=B6*2')
    // 從瀏覽器的選單再貼一次，沒有按鍵
    expect(await paste(7, 'Ctrl+Shift+V')).toBe('20')
    await native('paste')
    expect(bar().element.value).toBe('=B7*2')
  })

  it('Mac：⇧⌘V；Safari 要再按著 ⌥，打出來的是「◊」', async () => {
    secure()
    await sheet()
    await click(cell(1, 3).element)
    await native('copy')
    vi.stubGlobal('navigator', { platform: 'MacIntel', clipboard: navigator.clipboard })
    const paste = async (r: number, init: KeyboardEventInit) => {
      await click(cell(r, 3).element)
      now().dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyV', metaKey: true, bubbles: true, ...init }))
      await native('paste')
      return bar().element.value
    }
    expect(await paste(4, { key: 'v', shiftKey: true })).toBe('20')
    expect(await paste(5, { key: '◊', shiftKey: true, altKey: true })).toBe('20')
    expect(await paste(6, { key: 'v' })).toBe('=B6*2')
  })

  describe('瀏覽器不讓網頁讀剪貼簿', () => {
    it('剛在這張表複製的照樣貼得上', async () => {
      secure({ canRead: false })
      await sheet()
      await pick(1, 3, '複製')
      await pick(4, 3, '貼上')
      expect([await formula(4, 3), tip()]).toEqual(['=B4*2', null])
    })

    it('離開過視窗的說不準：請使用者自己按 Ctrl + V，那一次照剛才選的', async () => {
      secure({ canRead: false })
      await sheet()
      vi.useFakeTimers()
      await pick(1, 3, '複製')
      const copied = board.text
      copiedElsewhere(copied)
      vi.advanceTimersByTime(100)
      await pick(4, 3, '貼上')
      expect([text(4, 3), tip()]).toEqual(['', '瀏覽器不讓網頁讀剪貼簿，請按 Ctrl+V 貼上'])
      vi.advanceTimersByTime(100)
      expect(heard()).toBe('瀏覽器不讓網頁讀剪貼簿，請按 Ctrl+V 貼上')
      vi.useRealTimers()
      await key('Control', 'Ctrl+v')
      await native('paste')
      expect([bar().element.value, tip()]).toEqual(['=B4*2', null])
      await pick(5, 3, '只貼上值')
      await key('Control', 'Ctrl+v')
      await native('paste')
      expect([bar().element.value, tip()]).toEqual(['20', null])
      // 只有那一次
      await click(cell(6, 3).element)
      await key('Ctrl+v')
      await native('paste')
      expect(bar().element.value).toBe('=B6*2')
    })

    it('接著說的是別的事（排序）：之後按 Ctrl + V 也照舊', async () => {
      secure({ canRead: false })
      await sheet()
      await pick(1, 3, '複製')
      copiedElsewhere(board.text)
      await pick(4, 3, '只貼上值')
      await w.get('[role="toolbar"] button[aria-label^="由小到大排序"]').trigger('click')
      await settle()
      expect(tip()).toMatch(/依 C 欄由小到大/)
      await key('Control', 'Ctrl+v')
      await native('paste')
      expect(bar().element.value).toBe('=B4*2')
    })

    it('提示按了別的就收起來，之後按 Ctrl + V 照舊', async () => {
      secure({ canRead: false })
      await sheet()
      await pick(1, 3, '複製')
      copiedElsewhere(board.text)
      // 最後一個是從瀏覽器自己的選單貼上，沒有按鍵
      const steps = [() => key('ArrowDown'), () => click(cell(5, 3).element), () => right(cell(5, 3).element), () => key('Escape'), () => key('Shift+F10'), () => native('paste')]
      for (const step of steps) {
        await pick(4, 3, '只貼上值')
        expect(tip()).not.toBeNull()
        await step()
        expect(tip()).toBeNull()
        if (menu()) await key('Escape')
      }
      await click(cell(5, 3).element)
      await key('Ctrl+v')
      await native('paste')
      expect(bar().element.value).toBe('=B5*2')
    })

    it('在頁面別的地方複製過，也說不準', async () => {
      secure({ canRead: false })
      await sheet()
      const outside = document.body.appendChild(document.createElement('input'))
      for (const kind of ['copy', 'cut'] as const) {
        await pick(1, 3, '複製')
        await native(kind, outside)
        await pick(4, 3, '貼上')
        expect([text(4, 3), tip()]).toEqual(['', '瀏覽器不讓網頁讀剪貼簿，請按 Ctrl+V 貼上'])
      }
      // 用鍵盤在這張表複製的，知道是哪一份
      await click(cell(1, 3).element)
      await native('copy')
      await pick(4, 3, '貼上')
      expect([bar().element.value, tip()]).toEqual(['=B4*2', null])
    })

    it('還沒有複製過：也請使用者自己按', async () => {
      secure({ canRead: false })
      await sheet()
      await pick(4, 3, '貼上')
      expect(tip()).toBe('瀏覽器不讓網頁讀剪貼簿，請按 Ctrl+V 貼上')
    })

    it('瀏覽器還在問使用者，這時按了 Esc：右下角只有一句話', async () => {
      let refuse = () => {}
      secure().readText.mockReturnValue(new Promise((_, no) => (refuse = () => no(new Error('不准')))))
      await sheet()
      await pick(4, 3, '貼上')
      await key('Escape')
      const lines = () => w.findAll('.excel-leave').map((el) => el.text())
      expect(lines()).toHaveLength(1)
      refuse()
      await settle()
      expect(lines()).toEqual(['瀏覽器不讓網頁讀剪貼簿，請按 Ctrl+V 貼上'])
    })
  })

  it('http 的網站：複製得進系統剪貼簿；焦點、焦點框都跟沒離開過一樣', async () => {
    insecure()
    await sheet()
    await key('ArrowUp', 'ArrowUp')
    await click(cell(1, 3).element)
    const before = place()
    await pick(1, 3, '複製')
    expect(board.text).toBe('20\r\n')
    // 貼到 Word 是表格
    expect(board.html).toContain('<td>20</td>')
    expect([place(), document.querySelectorAll('textarea')]).toEqual([before, expect.objectContaining({ length: 0 })])
    // 接著打的字進得了這一格
    await key('7')
    expect(typed()).toBe('1,3 7|')
    await key('Escape')
    await pick(4, 3, '貼上')
    expect([bar().element.value, tip()]).toEqual(['=B4*2', null])
  })

  it('拿掉之後不再聽剪貼簿、視窗', async () => {
    const adding = [vi.spyOn(window, 'addEventListener'), vi.spyOn(document, 'addEventListener')]
    const removing = [vi.spyOn(window, 'removeEventListener'), vi.spyOn(document, 'removeEventListener')]
    const heardBy = (spies: typeof adding) => spies.flatMap((spy) => spy.mock.calls.filter(([kind]) => ['blur', 'copy', 'cut'].includes(kind)).map(([kind, run]) => [kind, run] as const))
    await show()
    const added = heardBy(adding)
    expect(added.map(([kind]) => kind).sort()).toEqual(expect.arrayContaining(['blur', 'copy', 'cut']))
    w.unmount()
    for (const one of added) expect(heardBy(removing)).toContainEqual(one)
  })

  it('寫不進系統剪貼簿：這張表裡還是貼得上', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await sheet()
    await pick(1, 3, '複製')
    expect(warn).toHaveBeenCalledOnce()
    await pick(4, 3, '貼上')
    expect(bar().element.value).toBe('=B4*2')
  })
})

describe('鍵盤', () => {
  it('Shift + F10、選單鍵：開在作用中那一格下面；按 Esc 回到那一格，焦點框照舊', async () => {
    await show()
    await click(cell(3, 2).element)
    await key('ArrowUp', 'ArrowDown')
    vi.spyOn(cell(3, 2).element, 'getBoundingClientRect').mockReturnValue(new DOMRect(120, 90, 80, 24))
    vi.spyOn(w.get('.excel-grid').element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 500, 400))
    const before = place()
    for (const press of ['Shift+F10', 'ContextMenu']) {
      expect(await key(press)).toBe(true)
      expect([opened(), menu()!.style.left, menu()!.style.top, nameOf(now())]).toEqual(['B3', '128px', '114px', '剪下'])
      await key('Escape')
      expect([opened(), place()]).toEqual([null, before])
    }
    expect(before).toMatch(/^3,2/)
  })

  it('關掉之後跟打開之前一樣：Tab 是下一格，不是離開；本來沒有焦點框的還是沒有', async () => {
    await show()
    const grid = w.get('.excel-grid').element
    const matches = vi.spyOn(grid, 'matches')
    for (const keyboard of [true, false]) {
      now().blur()
      matches.mockImplementation((selector) => (selector === ':focus-visible' ? keyboard : Element.prototype.matches.call(grid, selector)))
      await click(cell(3, 2).element)
      await key('ArrowUp', 'ArrowDown')
      // 從選單回來的，瀏覽器都算是鍵盤
      matches.mockReturnValue(true)
      await key('Shift+F10', 'Escape')
      // 不是剛走進表格：不用再說一次怎麼離開
      expect([place(), now().getAttribute('aria-describedby')]).toEqual([keyboard ? '3,2 有框' : '3,2', null])
      await key('Tab')
      expect([place(), w.find('.excel-leave').exists()]).toEqual([keyboard ? '3,3 有框' : '3,3', false])
    }
  })

  it('瀏覽器只送 contextmenu 的（在還沒開始打的輸入框上）：也是格子的選單', async () => {
    await show()
    await click(cell(3, 2).element)
    const event = mouse('contextmenu', now())
    await settle()
    expect([opened(), event.defaultPrevented]).toEqual(['B3', true])
  })

  it('作用中那一格捲到外面了：開在表格的邊上', async () => {
    await show()
    await click(cell(3, 2).element)
    vi.spyOn(w.get('.excel-grid').element, 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 100, 300, 200))
    const spot = vi.spyOn(cell(3, 2).element, 'getBoundingClientRect')
    spot.mockReturnValue(new DOMRect(-400, -90, 80, 24))
    await key('Shift+F10')
    expect([menu()!.style.left, menu()!.style.top]).toEqual(['50px', '100px'])
    await key('Escape')
    spot.mockReturnValue(new DOMRect(900, 700, 80, 24))
    await key('Shift+F10')
    expect([menu()!.style.left, menu()!.style.top]).toEqual(['350px', '300px'])
  })

  it('選好的範圍留著；用方向鍵選一項，按 Enter 之後接著打字', async () => {
    secure()
    await show()
    await click(cell(1, 1).element)
    await key('Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+F10')
    expect(opened()).toBe('A1:A3')
    await key('ArrowDown')
    expect(nameOf(now())).toBe('複製')
    now().click()
    await settle()
    expect([board.text, opened()]).toEqual(['1\r\n2\r\n3\r\n', null])
    await key('5')
    expect(typed()).toBe('1,1 5|')
  })

  it('正在打字時交給瀏覽器；其他按鍵不受影響', async () => {
    await show()
    await start(5, 1, '12')
    expect(await key('Shift+F10')).toBe(false)
    expect([opened(), typed()]).toEqual([null, '5,1 12|'])
    await key('Enter')
    expect([await key('F10'), opened()]).toEqual([false, null])
  })

  it('工作表的頁籤上也可以：焦點跟著移到新位置的頁籤', async () => {
    await show()
    api().addSheet()
    await settle()
    const button = (index: number) => tab(index).get('button').element as HTMLButtonElement
    button(1).focus()
    await key('Shift+F10')
    expect(opened()).toBe('Sheet2')
    await choose('往左移')
    expect([tabs(), tabName()]).toEqual([['Sheet2', 'Sheet1'], 'Sheet2'])
    expect(now()).toBe(button(0))
    await key('ContextMenu')
    await choose('往右移')
    expect([tabs(), now() === button(1)]).toEqual([['Sheet1', 'Sheet2'], true])
  })
})

describe('手指', () => {
  /** 按住這麼久打開選單 */
  const LONG = 500
  beforeEach(holdTimers)
  const hold = async (el: Element, ms: number, x = 200, y = 200) => {
    const f = finger(el)
    f.down(x, y)
    vi.advanceTimersByTime(ms)
    await settle()
    return f
  }

  it('按住一格：選起來、打開選單；放開之後都還在', async () => {
    await show()
    const f = await hold(cell(2, 2).element, HOLD)
    expect([selected(), opened()]).toEqual(['B2', null])
    vi.advanceTimersByTime(LONG - HOLD)
    await settle()
    expect(opened()).toBe('B2')
    f.up(200, 200)
    await settle()
    expect([opened(), selected()]).toEqual(['B2', 'B2'])
    // 選單打開之後手指再動，不是在選範圍
    f.move(400, 500)
    expect(selected()).toBe('B2')
  })

  it('在選好的範圍裡按住：範圍留著', async () => {
    await show()
    const first = await hold(cell(2, 2).element, HOLD)
    first.move(300, 400)
    first.up(300, 400)
    expect(selected()).toBe('B2:C4')
    const f = await hold(cell(3, 3).element, LONG, 300, 300)
    f.up(300, 300)
    await settle()
    expect([opened(), selected()]).toEqual(['B2:C4', 'B2:C4'])
  })

  it('在選好的範圍裡按住，沒等到選單就放開：選那一格；拖到別格：從那一格重新選', async () => {
    await show()
    const first = await hold(cell(2, 2).element, HOLD)
    first.move(300, 400)
    first.up(300, 400)
    const f = await hold(cell(3, 3).element, HOLD, 300, 300)
    // 手指抖一下，還在同一格
    f.move(306, 304)
    expect(selected()).toBe('B2:C4')
    f.up(306, 304)
    expect([selected(), opened()]).toEqual(['C3', null])
    const again = await hold(cell(3, 3).element, HOLD, 300, 300)
    again.move(500, 500)
    expect(selected()).toBe('C3:E5')
    again.up(500, 500)
    expect(selected()).toBe('C3:E5')
    // 按在字上：改用手指時那一格重畫，按到的字換成新的了，還是找得到是哪一格
    await select([2, 2], [3, 3])
    const word = cell(2, 2).get('.cell-display').element
    const last = await hold(word, HOLD, 200, 200)
    expect([selected(), word.isConnected]).toEqual(['B2:C3', false])
    last.up(200, 200)
    expect(selected()).toBe('B2')
  })

  it('按在把手上不動也打開；打開之後手指再動，不調大小、不填滿。正在拖的時候不打開', async () => {
    await show()
    const height = () => (head('row', 2).element as HTMLElement).style.height
    const edge = () => head('row', 2).get('.row-resize-handle').element
    await click(head('row', 2).element)
    const f = await hold(edge(), LONG, 0, 200)
    expect(opened()).toBe('A2:F2')
    f.move(0, 260)
    f.up(0, 260)
    await key('Escape')
    expect([opened(), height()]).toEqual([null, '24px'])
    // 慢慢拖：還不到長按會取消的 10px
    const slow = finger(edge())
    slow.down(0, 200)
    slow.move(0, 206)
    vi.advanceTimersByTime(LONG)
    await settle()
    expect([opened(), height()]).toEqual([null, '30px'])
    slow.move(0, 220)
    slow.up(0, 220)
    await settle()
    expect(height()).toBe('44px')

    await click(cell(1, 1).element)
    const g = await hold(w.get('.fill-handle').element, LONG, 100, 100)
    expect(opened()).toBe('A1')
    g.move(100, 400)
    g.up(100, 400)
    await key('Escape')
    expect([opened(), selected(), column(1, 4)]).toEqual([null, 'A1', '1,2,3,4'])
    const fill = finger(w.get('.fill-handle').element)
    fill.down(100, 148)
    fill.move(100, 152)
    vi.advanceTimersByTime(LONG)
    await settle()
    expect(opened()).toBe(null)
    fill.up(100, 152)
    await settle()
    expect([selected(), column(1, 4)]).toEqual(['A1:A2', '1,1,3,4'])
  })

  it('整欄、整列也是：在同一欄裡上下動不算拖', async () => {
    await show()
    const first = await hold(head('col', 2).element, HOLD, 200, 0)
    first.move(400, 100)
    first.up(400, 100)
    expect(selected()).toBe('B1:D8')
    const f = await hold(head('col', 3).element, HOLD, 300, 0)
    f.move(300, 300)
    expect(selected()).toBe('B1:D8')
    f.move(400, 300)
    expect(selected()).toBe('C1:D8')
    f.up(400, 300)
    const rows = await hold(head('row', 2).element, HOLD, 0, 200)
    rows.move(100, 400)
    rows.up(100, 400)
    const g = await hold(head('row', 3).element, HOLD, 0, 300)
    g.move(300, 300)
    expect(selected()).toBe('A2:F4')
    g.up(300, 300)
    expect(selected()).toBe('A3:F3')
    const long = await hold(head('row', 2).element, LONG, 0, 200)
    long.up(0, 200)
    await settle()
    expect(opened()).toBe('A2:F2')
  })

  it('按住時被系統中斷：範圍不變', async () => {
    await show()
    const first = await hold(cell(2, 2).element, HOLD)
    first.move(300, 400)
    first.up(300, 400)
    const f = await hold(cell(3, 3).element, HOLD, 300, 300)
    f.cancel(300, 300)
    expect(selected()).toBe('B2:C4')
    // 接著從別的地方拖，跟剛才那一次沒有關係
    const next = await hold(cell(6, 1).element, HOLD, 100, 600)
    next.move(200, 700)
    next.up(200, 700)
    await settle()
    expect(selected()).toBe('A6:B7')
  })
})

describe('工作表', () => {
  const onTab = async (index: number, name: string) => {
    await right(tab(index).get('button').element)
    await choose(name)
  }

  it('複製一張：公式、格式、凍結、看到哪裡都一樣，之後各改各的', async () => {
    await show()
    await start(5, 1, '=SUM(A1:A4)')
    await key('Enter')
    await pick(3, 2, '凍結上面 2 列、左邊 1 欄')
    await select([5, 1], [6, 2])
    await pick(5, 1, '合併儲存格')
    await onTab(0, '複製一張')
    expect([tabs(), tabName(), text(5, 1), selected()]).toEqual([['Sheet1', 'Sheet1 (2)'], 'Sheet1 (2)', '10', 'A5:B6'])
    expect([w.find('th.freeze-bottom').exists(), w.find('th.freeze-right').exists()]).toEqual([true, true])
    expect(w.emitted('sheet-add')).toEqual([[{ name: 'Sheet1 (2)' }]])
    await start(1, 1, '100')
    await key('Enter')
    await pick(1, 3, '取消凍結')
    await pick(5, 1, '取消合併')
    expect(text(5, 1)).toBe('109')
    api().switchSheet(0)
    await nextTick()
    expect([text(1, 1), text(5, 1), cell(5, 1).attributes('rowspan')]).toEqual(['1', '10', '2'])
    expect(w.find('th.freeze-bottom').exists()).toBe(true)
  })

  it('複製前面的：放在它後面，接著看的是複製出來的那一張', async () => {
    await show()
    api().addSheet()
    await settle()
    await start(1, 1, '別張')
    await key('Enter')
    await onTab(0, '複製一張')
    expect([tabs(), tabName(), text(1, 1)]).toEqual([['Sheet1', 'Sheet1 (2)', 'Sheet2'], 'Sheet1 (2)', '1'])
  })

  it('在後面的分頁按右鍵，先換到那一張；往左、往右移，別張的公式照樣對', async () => {
    await show()
    api().addSheet()
    await settle()
    await start(1, 1, '=Sheet1!A2*10')
    await key('Enter')
    api().addSheet()
    await settle()
    await onTab(1, '往左移')
    expect([tabs(), tabName(), text(1, 1)]).toEqual([['Sheet2', 'Sheet1', 'Sheet3'], 'Sheet2', '20'])
    await onTab(0, '往右移')
    await onTab(1, '往右移')
    expect([tabs(), tabName()]).toEqual([['Sheet1', 'Sheet3', 'Sheet2'], 'Sheet2'])
    // 滑鼠點的：焦點不用跟著跑到頁籤上
    expect(now().closest('.excel-grid')).not.toBeNull()
  })

  it('重新命名：打開輸入框；在輸入框裡按右鍵是瀏覽器自己的選單', async () => {
    await show()
    await onTab(0, '重新命名')
    const field = () => w.find<HTMLInputElement>('.sheet-rename-input')
    expect([field().element.value, now() === field().element]).toEqual(['Sheet1', true])
    expect(mouse('contextmenu', field().element, { button: 2 }).defaultPrevented).toBe(false)
    // Excel 不收的字換成空格；最多 31 個字
    expect(field().attributes('maxlength')).toBe('31')
    await field().setValue('2026/01')
    await key('Enter')
    expect(tabs()).toEqual(['2026 01'])
    await onTab(0, '重新命名')
    await field().setValue('/')
    await key('Enter')
    expect(tabs()).toEqual(['2026 01'])
    // 沒有改就按 Enter：不會跟自己重複
    await onTab(0, '重新命名')
    await key('Enter')
    expect(tabs()).toEqual(['2026 01'])
  })

  it('刪除；只剩一張時不能按。分頁旁邊空白的地方不打開', async () => {
    await show()
    api().addSheet()
    await settle()
    await onTab(0, '刪除')
    expect([tabs(), w.emitted('sheet-remove')]).toEqual([['Sheet2'], [[{ name: 'Sheet1' }]]])
    await right(tab(0).get('button').element)
    expect(items().find((el) => nameOf(el) === '刪除')!.getAttribute('aria-disabled')).toBe('true')
    await key('Escape')
    await right(tab(0).element.parentElement!)
    expect(opened()).toBeNull()
  })

  it('一開始的名稱也要是 Excel 收得下的', async () => {
    await show({ defaultSheetName: '2026/12' })
    api().addSheet()
    await settle()
    expect(tabs()).toEqual(['2026 12', '2026 13'])
  })
})
