import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, bar, cell, clear, click, heard, inBar, key, layOut, now, offer, press, select, selected, show, start, tab, tabName, text, tip, tool, typed, w } from '../shared/excelEditor'
import { type } from '../shared/ime'
import { focusedName, pressKey, settle } from '../shared/pressKey'

/** 整張工作表的新增、刪除、改名、換位置：按錯了救得回來。公式怎麼跟著改另外在 sheets.spec.ts 測 */
beforeEach(layOut)
afterEach(clear)

const tabs = () => w.findAll('.sheet-tab').map((el) => el.text().replace('×', '')).join(' ')
const cross = (index: number) => tab(index).get('.sheet-close').element
const events = () => ['sheet-add', 'sheet-remove'].map((name) => (w.emitted(name) ?? []).map(([sheet]) => (sheet as { name: string }).name).join(' '))
const undoable = () => w.get('[role="toolbar"] button[aria-label^="復原"]').attributes('disabled') === undefined

/** 兩張：Sheet1 的 C1 用到 Sheet2 的 A1；看的是 Sheet2，選到 B2:C3 */
async function pair() {
  await show()
  await start(1, 3, '=Sheet2!A1*2')
  await key('Enter')
  api().addSheet()
  await settle()
  await start(1, 1, '7')
  await key('Enter')
  await select([2, 2], [3, 3])
}
/** 改名成 name，按 Enter */
async function rename(index: number, name: string) {
  await tab(index).trigger('dblclick')
  await settle()
  now().value = ''
  await type(now(), name)
  await key('Enter')
}

describe('刪掉工作表', () => {
  it('說一聲，旁邊的「復原」按下去就回來：內容、選到的地方、指向它的公式都在', async () => {
    await pair()
    vi.useFakeTimers()
    await click(cross(1))
    expect([tabs(), tabName(), text(1, 3)]).toEqual(['Sheet1', 'Sheet1', '#REF!'])
    expect([tip(), offer().text()]).toEqual(['已刪除「Sheet2」', '復原'])
    vi.advanceTimersByTime(100)
    expect(heard()).toBe('已刪除「Sheet2」')

    await click(offer().element)
    expect([tabs(), tabName(), text(1, 1), selected()]).toEqual(['Sheet1 Sheet2', 'Sheet2', '7', 'B2:C3'])
    expect([tip(), offer().exists()]).toEqual(['', false])
    expect(events()).toEqual(['Sheet2 Sheet2', 'Sheet2'])
    api().switchSheet(0)
    await settle()
    expect(text(1, 3)).toBe('14')
  })

  it('Ctrl + Z 也可以，再按 Ctrl + Y 又刪掉；v-model 是正在看的那一張', async () => {
    await pair()
    await click(cross(1))
    // 按下去的那顆不見了：焦點在表格上，鍵盤才有作用
    expect(now().closest<HTMLElement>('[data-rc]')?.dataset.rc).toBe('2,3')
    await key('Ctrl+z')
    expect([tabs(), tabName()]).toEqual(['Sheet1 Sheet2', 'Sheet2'])
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual([[{ A: '7' }]])
    await key('Ctrl+y')
    expect([tabs(), tabName(), text(1, 1)]).toEqual(['Sheet1', 'Sheet1', '1'])
    expect(events()).toEqual(['Sheet2 Sheet2', 'Sheet2 Sheet2'])
    expect((w.emitted('update:modelValue')!.at(-1) as [unknown[]])[0]).toHaveLength(4)
  })

  it('刪的是別張：繼續看原本那張；復原時帶你去看放回來的', async () => {
    await pair()
    await click(cross(0))
    expect([tabs(), tabName(), selected(), tip()]).toEqual(['Sheet2', 'Sheet2', 'B2:C3', '已刪除「Sheet1」'])
    await click(offer().element)
    expect([tabs(), tabName(), text(1, 3)]).toEqual(['Sheet1 Sheet2', 'Sheet1', '14'])
  })

  it('做了別的事就收起來；程式呼叫 removeSheet() 刪的不說，一樣可以復原', async () => {
    await pair()
    await click(cross(1))
    await key('ArrowDown')
    expect(tip()).toBe('')
    await key('Ctrl+z')
    api().removeSheet(1)
    await settle()
    expect([tabs(), tip()]).toEqual(['Sheet1', ''])
    await key('Ctrl+z')
    expect(tabs()).toBe('Sheet1 Sheet2')
  })

  it('用鍵盤刪的：焦點還在頁籤上，按 Ctrl + Z 就回來', async () => {
    await pair()
    await pressKey(cross(1))
    expect([tabs(), focusedName()]).toEqual(['Sheet1', 'Sheet1'])
    expect(await key('Ctrl+z')).toBe(true)
    expect([tabs(), tabName()]).toEqual(['Sheet1 Sheet2', 'Sheet2'])
  })

  it('格子裡打到一半的先收下：不會寫進旁邊那張，復原回來還在', async () => {
    await pair()
    await start(4, 1, '99')
    api().removeSheet(1)
    await settle()
    expect([tabs(), typed(), text(4, 1)]).toEqual(['Sheet1', '', '4'])
    api().undo()
    await settle()
    expect([tabName(), text(4, 1)]).toEqual(['Sheet2', '99'])
  })

  it('公式列打到一半的也收下：復原回來還在', async () => {
    await pair()
    await click(cell(4, 1).element)
    await click(bar().element)
    await type(bar().element, '打到一半')
    api().removeSheet(1)
    await settle()
    expect([tabs(), bar().element.value]).toEqual(['Sheet1', ''])
    api().undo()
    await settle()
    expect([tabName(), text(4, 1)]).toEqual(['Sheet2', '打到一半'])
  })
})

describe('新增、改名、換位置', () => {
  it('新增的：復原就沒有了，回到原本那張；重做又是同一張', async () => {
    await show()
    await click(cell(3, 2).element)
    await click(w.get('.sheet-add').element)
    expect([tabs(), tabName(), undoable()]).toEqual(['Sheet1 Sheet2', 'Sheet2', true])
    await tool('復原')
    expect([tabs(), tabName(), selected(), undoable()]).toEqual(['Sheet1', 'Sheet1', 'B3', false])
    await tool('重做')
    expect([tabs(), tabName()]).toEqual(['Sheet1 Sheet2', 'Sheet2'])
    expect(events()).toEqual(['Sheet2 Sheet2', 'Sheet2'])
  })

  it('格子裡打到一半呼叫 addSheet()：先收下，復原的只有新增的那一張', async () => {
    await show()
    await start(1, 1, '99')
    api().addSheet()
    await settle()
    api().undo()
    await settle()
    expect([tabs(), text(1, 1)]).toEqual(['Sheet1', '99'])
  })

  it('改名：焦點在頁籤上也能按 Ctrl + Z，公式一起回來', async () => {
    await pair()
    await rename(1, '原料')
    expect([tabs(), focusedName()]).toEqual(['Sheet1 原料', '原料'])
    for (const redo of ['Ctrl+Shift+z', 'Ctrl+y']) {
      expect(await key('Ctrl+z')).toBe(true)
      expect(tabs()).toBe('Sheet1 Sheet2')
      expect(await key(redo)).toBe(true)
      expect(tabs()).toBe('Sheet1 原料')
    }
    await key('Ctrl+z')
    api().switchSheet(0)
    await click(cell(1, 3).element)
    expect(bar().element.value).toBe('=Sheet2!A1*2')
  })

  it('名字打到一半按「復原」：先收下，復原的就是它', async () => {
    await pair()
    await tab(1).trigger('dblclick')
    await settle()
    now().value = ''
    await type(now(), '原料')
    api().undo()
    await settle()
    expect([tabs(), w.find('.sheet-rename-input').exists()]).toEqual(['Sheet1 Sheet2', false])
    api().redo()
    await settle()
    expect(tabs()).toBe('Sheet1 原料')
  })

  it('改名到一半刪掉前面那張：改到的還是原本要改的那一張', async () => {
    await pair()
    await tab(1).trigger('dblclick')
    await settle()
    now().value = ''
    await type(now(), '原料')
    api().removeSheet(0)
    await settle()
    expect([tabs(), w.find('.sheet-rename-input').exists()]).toEqual(['原料', false])
  })

  it('複製、換位置也是；看的一直是同一張', async () => {
    await pair()
    const menu = async (name: string) => {
      const el = w.get('.sheet-tab.active button').element
      await press(el, { button: 2 })
      el.dispatchEvent(new MouseEvent('contextmenu', { button: 2, bubbles: true, cancelable: true }))
      await settle()
      ;[...document.querySelectorAll<HTMLButtonElement>('[role="menu"] button')].find((item) => item.textContent?.includes(name))!.click()
      await settle()
    }
    await menu('往左移')
    expect([tabs(), tabName()]).toEqual(['Sheet2 Sheet1', 'Sheet2'])
    await key('Ctrl+z')
    expect([tabs(), tabName(), selected()]).toEqual(['Sheet1 Sheet2', 'Sheet2', 'B2:C3'])
    await menu('複製一張')
    expect([tabs(), tabName()]).toEqual(['Sheet1 Sheet2 Sheet2 (2)', 'Sheet2 (2)'])
    await key('Ctrl+z')
    expect([tabs(), tabName(), selected()]).toEqual(['Sheet1 Sheet2', 'Sheet2', 'B2:C3'])
    await menu('刪除')
    expect([tabs(), tip(), offer().text()]).toEqual(['Sheet1', '已刪除「Sheet2」', '復原'])
    await click(offer().element)
    expect([tabs(), tabName(), selected()]).toEqual(['Sheet1 Sheet2', 'Sheet2', 'B2:C3'])
  })
})

describe('復原、重做', () => {
  it('格子裡打到一半呼叫 undo()：先收下，復原的就是它', async () => {
    await show()
    await start(1, 1, '99')
    expect(typed()).toBe('1,1 99|')
    api().undo()
    await settle()
    expect([typed(), text(1, 1)]).toEqual(['', '1'])
    api().redo()
    await settle()
    expect(text(1, 1)).toBe('99')
  })

  it('公式列打到一半呼叫 undo() 也是', async () => {
    await show()
    await inBar(1, 1, '99')
    api().undo()
    await settle()
    expect([bar().element.value, text(1, 1)]).toEqual(['1', '1'])
    api().redo()
    await settle()
    expect(text(1, 1)).toBe('99')
  })

  it('帶你去看別張工作表；換回來時還在原本的地方', async () => {
    await pair()
    api().switchSheet(0)
    await settle()
    await start(1, 1, '5')
    await key('Enter')
    api().switchSheet(1)
    await settle()
    await select([4, 4], [5, 5])
    await key('Ctrl+z')
    expect([tabName(), text(1, 1)]).toEqual(['Sheet1', '1'])
    api().switchSheet(1)
    await settle()
    expect([tabName(), selected()]).toEqual(['Sheet2', 'D4:E5'])
  })

  it('換過位置之後改內容、復原：看的還是同一張', async () => {
    await pair()
    api().switchSheet(0)
    await settle()
    await start(1, 1, '5')
    await key('Enter')
    api().removeSheet(1)
    await settle()
    // 改 Sheet1 的時候排第一，現在也是；Sheet2 放回來之後再復原改內容的那一步
    api().undo()
    api().undo()
    await settle()
    expect([tabs(), tabName(), text(1, 1)]).toEqual(['Sheet1 Sheet2', 'Sheet1', '1'])
  })

  it('焦點在按鈕上，只有復原、重做的鍵有作用；唯讀的都沒有', async () => {
    await pair()
    ;(tab(0).get('button').element as HTMLElement).focus()
    for (const name of ['Ctrl+b', 'Delete', 'x', 'ArrowDown']) expect([name, await key(name)]).toEqual([name, false])
    await w.setProps({ editable: false })
    for (const name of ['Ctrl+z', 'Ctrl+y']) expect([name, await key(name)]).toEqual([name, false])
    api().undo()
    await settle()
    expect([tabs(), text(1, 1)]).toEqual(['Sheet1 Sheet2', '7'])
  })
})
