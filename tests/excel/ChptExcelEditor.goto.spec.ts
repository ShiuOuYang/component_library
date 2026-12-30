import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, bar, cell, clear, click, heard, inBar, key, layOut, mouse, now, select, selected, show, start, tabName, text, typed, w } from '../shared/excelEditor'
import { commit, compose, imeKey, type } from '../shared/ime'
import { settle } from '../shared/pressKey'

/** 名稱框打位址跳過去，Ctrl + G；ref 的 goTo() */

beforeEach(layOut)
afterEach(clear)

const box = () => w.get<HTMLInputElement>('[data-name-box]')
/** 名稱框裡的字，[ ] 是選起來的；不對的前面有 ! */
const shown = () => {
  const { value, selectionStart: from, selectionEnd: to } = box().element
  const picked = now() === box().element && from !== to ? `${value.slice(0, from!)}[${value.slice(from!, to!)}]${value.slice(to!)}` : value
  return `${box().attributes('aria-invalid') ? '!' : ''}${picked}`
}
/** 焦點在表格上，隨時可以打字 */
const isReady = () => now().matches('.cell-ready')
/** 點名稱框，從頭打 */
async function go(address: string) {
  await click(box().element)
  box().element.value = ''
  await type(box().element, address)
  await key('Enter')
}

describe('名稱框', () => {
  it('平常是作用中的那一格；點一下全部選起來，接著打就換掉；按 Enter 跳過去，可以直接打字', async () => {
    await show()
    await click(cell(2, 2).element)
    expect(shown()).toBe('B2')
    await click(box().element)
    expect([now(), shown()]).toEqual([box().element, '[B2]'])
    box().element.value = ''
    await type(box().element, 'c5')
    // 攔下來的：放在表單裡時不會送出整張表單
    expect(await key('Enter')).toBe(true)
    expect([shown(), selected(), isReady()]).toEqual(['C5', 'C5', true])
  })

  it('跳過去之後 Tab、Tab、Enter 回到跳到的那一欄，不是原本的', async () => {
    await show()
    await click(cell(1, 1).element)
    await key('Tab')
    await go('C3')
    await key('Tab', 'Enter')
    expect(selected()).toBe('C4')
  })

  it('範圍、整欄、整列、反著寫的、全形的', async () => {
    await show()
    for (const [address, range] of [['A2:C4', 'A2:C4'], ['c4:a2', 'A2:C4'], ['B:C', 'B1:C8'], ['2:3', 'A2:F3'], ['Ｂ３', 'B3'], ['$D$4', 'D4']]) {
      await go(address)
      expect([address, selected(), isReady()]).toEqual([address, range, true])
    }
    expect(shown()).toBe('D4')
  })

  it('別張工作表：切過去', async () => {
    await show()
    api().addSheet()
    await settle()
    expect(tabName()).toBe('Sheet2')
    await go('sheet1!b2:b3')
    expect([tabName(), selected(), shown()]).toEqual(['Sheet1', 'B2:B3', 'B2'])
    await go('Sheet3!A1')
    expect([tabName(), shown()]).toEqual(['Sheet1', '![Sheet3!A1]'])
  })

  it('合併的格子：選到整塊', async () => {
    await show()
    await select([2, 3], [4, 5])
    await click(w.get('button[aria-label^="合併"]').element)
    await go('D3')
    expect([selected(), shown()]).toEqual(['C2:E4', 'C2'])
  })

  it('沒有這一格、看不懂的：變紅、留在原地，唸出來；改了就不紅', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await show()
    await click(cell(2, 2).element)
    for (const address of ['A9', 'G1', 'A0', 'QTY', 'A1+B1', '']) {
      await go(address)
      expect([address, shown(), selected()]).toEqual([address, `!${address && `[${address}]`}`, 'B2'])
      vi.advanceTimersByTime(100)
      expect(heard()).toBe(`沒有「${address}」這一格`)
    }
    await type(box().element, 'A')
    expect(shown()).toBe('A')
  })

  it('尾巴超出去的到最後一列、最後一欄為止', async () => {
    await show()
    await go('B2:Z99')
    expect(selected()).toBe('B2:F8')
  })

  it('Esc 不跳了，回到表格；離開也是', async () => {
    await show()
    await click(cell(2, 2).element)
    await click(box().element)
    await type(box().element, '9')
    expect(await key('Escape')).toBe(true)
    expect([shown(), selected(), isReady()]).toEqual(['B2', 'B2', true])
    // 沒打東西的往外傳：在對話框裡，是要關掉對話框
    await click(box().element)
    expect(await key('Escape')).toBe(false)
    expect(isReady()).toBe(true)
    await go('ZZ1')
    expect(shown()).toBe('![ZZ1]')
    await click(cell(3, 1).element)
    expect([shown(), selected()]).toEqual(['A3', 'A3'])
  })

  it('切到別的視窗查一下再回來，打到一半的還在', async () => {
    await show()
    await click(box().element)
    await type(box().element, ':B')
    box().element.dispatchEvent(new FocusEvent('blur'))
    box().element.dispatchEvent(new FocusEvent('focus'))
    await settle()
    // 也不會整段選起來，一接著打就不見了
    expect(shown()).toBe('A1:B')
  })

  it('已經在打的，點一下是移游標，不是全部重選', async () => {
    await show()
    expect(mouse('mousedown', box().element).defaultPrevented).toBe(true)
    expect(now()).toBe(box().element)
    expect(mouse('mousedown', box().element).defaultPrevented).toBe(false)
  })

  it('輸入法選字的 Enter 不是送出', async () => {
    await show()
    await click(box().element)
    box().element.value = ''
    await compose(box().element, 'ㄅ', 'b')
    expect(await imeKey(box().element, 'Enter')).toBe(false)
    expect(w.emitted('selection-change')).toBeUndefined()
    await commit(box().element, 'b3')
    await key('Enter')
    expect(selected()).toBe('B3')
  })

  it('範圍的唸出選到哪裡、加起來多少；一格的由那一格自己唸', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await show()
    await go('A1:A4')
    vi.advanceTimersByTime(100)
    expect(heard()).toBe('A1:A4，平均值 2.5，項目個數 4，加總 10')
    vi.advanceTimersByTime(10000)
    await go('A2')
    vi.advanceTimersByTime(100)
    expect(heard()).toBe('')
  })

  it('唯讀的也可以跳；格子裡打到一半的先收下', async () => {
    await show({ editable: false })
    await go('B3')
    expect(selected()).toBe('B3')
    w.unmount()
    await show()
    await start(5, 5, '7')
    await click(box().element)
    expect([text(5, 5), shown()]).toEqual(['7', '[E5]'])
  })
})

describe('Ctrl + G', () => {
  it('跳到名稱框，打完 Enter 就到了', async () => {
    await show()
    await click(cell(2, 2).element)
    expect(await key('Ctrl+g')).toBe(true)
    expect([now(), shown()]).toEqual([box().element, '[B2]'])
    // 再按一次還在這裡，不會叫出瀏覽器的
    box().element.value = ''
    await type(box().element, 'A4')
    await key('Enter')
    expect(selected()).toBe('A4')
  })

  it('格子裡、公式列打到一半的先收下', async () => {
    await show()
    await start(5, 5, '7')
    expect(await key('Ctrl+g')).toBe(true)
    expect([now(), text(5, 5)]).toEqual([box().element, '7'])
    await inBar(5, 6, '8')
    expect(await key('Ctrl+g')).toBe(true)
    expect([now(), text(5, 6)]).toEqual([box().element, '8'])
  })

  it('公式等著放位址的時候不跳：一離開就收下了', async () => {
    await show()
    await start(5, 5, '=1+')
    expect(await key('Ctrl+g')).toBe(false)
    expect(typed()).toBe('5,5 =1+|')
  })

  it('⌘G、Ctrl + Shift + G 是瀏覽器的；在尋找的時候是下一個；沒有工具列就留給瀏覽器', async () => {
    await show()
    await click(cell(1, 1).element)
    expect([await key('Meta+g'), await key('Ctrl+Shift+g')]).toEqual([false, false])
    await key('Ctrl+f')
    await type(now(), '0')
    const field = now()
    expect(await key('Ctrl+g')).toBe(true)
    expect(now()).toBe(field)
    await w.setProps({ showToolbar: false })
    await key('Escape')
    expect(await key('Ctrl+g')).toBe(false)
  })
})

describe('ref 的 goTo()', () => {
  it('跳過去、選起來，說有沒有這一格', async () => {
    await show({ showToolbar: false })
    expect([api().goTo('B3'), selected()]).toEqual([true, 'B3'])
    await settle()
    expect(isReady()).toBe(true)
    expect([api().goTo("'Sheet1'!A1:B2"), selected()]).toEqual([true, 'A1:B2'])
    expect([api().goTo('Z1'), api().goTo('Sheet9!A1'), api().goTo('LOT-1'), selected()]).toEqual([false, false, false, 'A1:B2'])
  })

  it('內容比 rowCount 多的也跳得到', async () => {
    await show({ modelValue: Array.from({ length: 60 }, (_, i) => ({ A: i + 1 })) })
    await go('A60')
    expect([selected(), bar().element.value]).toEqual(['A60', '60'])
    expect(api().goTo('A62')).toBe(false)
  })
})
