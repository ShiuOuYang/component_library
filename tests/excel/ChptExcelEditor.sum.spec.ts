import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { api, bar, cell, clear, click, drag, framed, head, heard, inBar, key, layOut, now, release, select, selected, show, start, tab, tabName, text, typed, w } from '../shared/excelEditor'
import { type } from '../shared/ime'
import { settle } from '../shared/pressKey'
import { SUPPORTED_FUNCTIONS } from '@/components/library/excel/formula/formulaEngine'

/** 選好幾格時下面的平均值、個數、加總；Σ 一鍵加總；算出來的照那些數字的格式顯示 */

beforeEach(layOut)
afterEach(clear)

/** 下面那一列寫的 */
const strip = () => w.findAll('[data-stat]').map((el) => el.findAll('span').map((part) => part.text()).join(' ')).join('｜')
const stat = (key: string) => w.get(`[data-stat="${key}"]`)
const sigma = () => w.get('button[aria-label^="自動加總"]')
const clickSigma = () => click(sigma().element)
/** 第幾欄從上到下寫的 */
const column = (c: number, last = 6) => Array.from({ length: last }, (_, i) => text(i + 1, c)).join(' ').trim()
const sums = () => (w.emitted('update:modelValue') ?? []).length
/** 選一塊，設格式 */
async function format(from: [number, number], to: [number, number], numFmt: string) {
  await select(from, to)
  await w.get('select').setValue(numFmt)
  await settle()
}
/** A 欄上班、B 欄下班時間 */
const TIMES = [1, 2, 3].map(() => ({ A: '=TIME(8,0,0)', B: '=TIME(20,30,0)' }))

describe('選好幾格時的統計', () => {
  it('選了兩格以上有內容的才有：平均值、項目個數、加總', async () => {
    await show()
    expect(strip()).toBe('')
    await click(cell(1, 1).element)
    expect(strip()).toBe('')
    await select([1, 1], [4, 1])
    expect(strip()).toBe('平均值 2.5｜項目個數 4｜加總 10')
    await select([4, 1], [6, 1])
    expect(strip()).toBe('')
    await click(head('col', 2).element)
    expect(strip()).toBe('平均值 25｜項目個數 4｜加總 100')
    await click(cell(1, 1).element)
    expect(strip()).toBe('')
  })

  it('拖的時候就看得到', async () => {
    await show()
    await drag(cell(1, 1).element, [2, 1])
    expect(strip()).toBe('平均值 1.5｜項目個數 2｜加總 3')
    await drag(cell(1, 1).element, [2, 2])
    expect(strip()).toBe('平均值 8.25｜項目個數 4｜加總 33')
    await release()
  })

  it('內容變了跟著變；合併的只有一格', async () => {
    await show()
    await select([1, 1], [2, 1])
    await w.setProps({ modelValue: [{ A: 5 }, { A: 7 }] })
    await settle()
    expect(strip()).toBe('平均值 6｜項目個數 2｜加總 12')
    await click(w.get('button[aria-label^="合併"]').element)
    expect([strip(), selected()]).toEqual(['', 'A1:A2'])
  })

  it('summary 換成別的；false、空的不顯示', async () => {
    await show({ summary: ['max', 'min', 'numbers'] })
    await select([1, 1], [4, 2])
    expect(strip()).toBe('最大值 40｜最小值 1｜數字個數 8')
    for (const summary of [false, []]) {
      await w.setProps({ summary })
      expect(strip()).toBe('')
    }
    await w.setProps({ summary: true })
    expect(strip()).toBe('平均值 13.75｜項目個數 8｜加總 110')
  })

  it('工具列、頁籤都藏起來時，沒有指定就不顯示；只藏一個的照樣顯示', async () => {
    await show({ showToolbar: false, showSheetTabs: false })
    await select([1, 1], [4, 1])
    expect(strip()).toBe('')
    await w.setProps({ summary: true })
    expect(strip()).toBe('平均值 2.5｜項目個數 4｜加總 10')
    await w.setProps({ summary: undefined, showSheetTabs: true })
    expect(strip()).toBe('平均值 2.5｜項目個數 4｜加總 10')
    await w.setProps({ showToolbar: true, showSheetTabs: false })
    expect(strip()).toBe('平均值 2.5｜項目個數 4｜加總 10')
  })

  it('沒有頁籤時那一列一直都在，選好幾格下面的內容才不會跳；都不顯示的就沒有', async () => {
    await show({ showSheetTabs: false })
    const rows = () => w.findAll('.min-h-8').length
    expect(rows()).toBe(1)
    await select([1, 1], [4, 1])
    expect(rows()).toBe(1)
    await w.setProps({ summary: false })
    expect(rows()).toBe(0)
  })

  it('照選到的格式寫；看得出有幾格錯誤值', async () => {
    await show({ modelValue: [{ A: 1000, B: 1 }, { A: 2500, B: '=1/0' }] })
    await format([1, 1], [2, 1], '#,##0')
    expect(strip()).toBe('平均值 1,750.00｜項目個數 2｜加總 3,500')
    await select([1, 1], [2, 2])
    expect(strip()).toBe('項目個數 4｜錯誤值 1')
  })

  describe('按一下複製', () => {
    const clipboard = (writeText: () => Promise<void>) => vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn(writeText) } })

    it('複製的是數字本身；說複製好了，兩秒後變回來；還是可以接著打字', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      clipboard(() => Promise.resolve())
      await show({ modelValue: [{ A: 1000 }, { A: 2500 }] })
      await format([1, 1], [2, 1], '#,##0')
      await click(stat('sum').element)
      await flushPromises()
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('3500')
      expect(strip()).toBe('平均值 1,750.00｜項目個數 2｜已複製 3,500')
      vi.advanceTimersByTime(100)
      expect(heard()).toBe('已複製加總 3500')
      vi.advanceTimersByTime(3000)
      await settle()
      expect(strip()).toBe('平均值 1,750.00｜項目個數 2｜加總 3,500')
      expect([selected(), now().matches('.cell-ready')]).toEqual(['A1:A2', true])
    })

    it('沒有複製到要說', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      clipboard(() => Promise.reject(new Error('不准')))
      await show()
      await select([1, 1], [4, 1])
      await click(stat('average').element)
      await flushPromises()
      expect(strip()).toBe('複製失敗 2.5｜項目個數 4｜加總 10')
      vi.advanceTimersByTime(100)
      expect(heard()).toBe('複製失敗')
    })
  })

  it('用鍵盤選的，唸出選到哪裡、加起來多少；用滑鼠選的不唸', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await show()
    const said = async (...keys: string[]) => {
      await key(...keys)
      vi.advanceTimersByTime(100)
      return heard()
    }
    await select([1, 1], [2, 1])
    vi.advanceTimersByTime(100)
    expect(heard() ?? '').toBe('')
    await click(cell(4, 1).element)
    // 走一格的由那一格自己唸
    expect((await said('ArrowUp', 'ArrowUp', 'ArrowUp')) ?? '').toBe('')
    expect(await said('Shift+ArrowDown')).toBe('A1:A2，平均值 1.5，項目個數 2，加總 3')
    // 按得很快的只唸最後停的地方
    expect(await said('Shift+ArrowDown', 'Shift+ArrowRight')).toBe('A1:B3，平均值 11，項目個數 6，加總 66')
    expect(await said('Shift+ArrowUp', 'Shift+ArrowUp', 'Shift+ArrowLeft')).toBe('A1')
    expect(await said('Ctrl+ ')).toBe('A1:A8，平均值 2.5，項目個數 4，加總 10')
    expect(await said('Shift+ ')).toBe('A1:F1，平均值 5.5，項目個數 2，加總 11')
    expect(await said('Ctrl+a')).toBe('A1:F8，平均值 13.75，項目個數 8，加總 110')
  })
})

describe('Σ 自動加總', () => {
  it('帶入上面那一段、框起來、唸出來；再按一次收下', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await show()
    await click(cell(5, 1).element)
    await clickSigma()
    expect([typed(), framed()]).toEqual(['5,1 =SUM(A1:A4|', '1,1 2,1 3,1 4,1'])
    vi.advanceTimersByTime(100)
    expect(heard()).toBe('=SUM(A1:A4')
    await clickSigma()
    expect([typed(), text(5, 1), selected()]).toEqual(['', '10', 'A5'])
    await click(cell(5, 1).element)
    expect(bar().element.value).toBe('=SUM(A1:A4)')
  })

  it('不對的話拖別的範圍就換掉；Enter 收下、往下一格', async () => {
    await show()
    await click(cell(5, 1).element)
    await clickSigma()
    await drag(cell(2, 2).element, [3, 2])
    await release()
    expect(typed()).toBe('5,1 =SUM(B2:B3|')
    await key('Enter')
    expect([text(5, 1), selected()]).toEqual(['50', 'A6'])
  })

  it('左邊的也可以；接著打逗號、點別的格子', async () => {
    await show()
    await click(cell(2, 3).element)
    await clickSigma()
    expect(typed()).toBe('2,3 =SUM(A2:B2|')
    await type(now(), ',')
    await click(cell(4, 1).element)
    await key('Enter')
    expect(text(2, 3)).toBe('26')
  })

  it('旁邊沒有數字：先放好 =SUM(，等著點格子；再按一次不會多一個', async () => {
    await show()
    await click(cell(7, 6).element)
    await clickSigma()
    expect(typed()).toBe('7,6 =SUM(|')
    await clickSigma()
    expect(typed()).toBe('7,6 =SUM(|')
    await key('Escape')
    expect([typed(), text(7, 6)]).toEqual(['', ''])
  })

  it('Esc 不要了，原本的內容還在', async () => {
    await show()
    await click(cell(4, 1).element)
    await clickSigma()
    expect(typed()).toBe('4,1 =SUM(A1:A3|')
    await key('Escape')
    expect([text(4, 1), sums()]).toEqual(['4', 0])
  })

  it('總計：緊接在小計下面的只加小計', async () => {
    await show({ modelValue: [1, 2, '=SUM(A1:A2)', 3, 4, '=SUM(A4:A5)'].map((A) => ({ A })) })
    await click(cell(7, 1).element)
    await clickSigma()
    expect([typed(), framed()]).toEqual(['7,1 =SUM(A3,A6|', '3,1 6,1'])
    await clickSigma()
    expect(text(7, 1)).toBe('10')
  })

  it('拖別張工作表的，再按一次收下、回到原本那一格', async () => {
    await show()
    api().addSheet()
    await settle()
    await click(cell(2, 2).element)
    await clickSigma()
    await click(tab(0).element)
    await drag(cell(1, 1).element, [3, 1])
    await release()
    expect(bar().element.value).toBe('=SUM(Sheet1!A1:A3')
    await clickSigma()
    expect([tabName(), selected(), text(2, 2)]).toEqual(['Sheet2', 'B2', '6'])
  })

  it('公式打完了、還看著別張工作表：先收下、回到原本那一格', async () => {
    await show()
    api().addSheet()
    await settle()
    await inBar(2, 2, '=MAX(')
    await click(tab(0).element)
    await click(cell(4, 1).element)
    await type(now(), ')')
    expect([tabName(), typed()]).toEqual(['Sheet1', '公式列 =MAX(Sheet1!A4)|'])
    await key('Alt+=')
    expect([tabName(), typed()]).toEqual(['Sheet2', '2,2 =SUM(|'])
    await key('Escape')
    expect(text(2, 2)).toBe('4')
  })

  it('公式打到一半：接在後面', async () => {
    await show()
    await start(6, 4, '=1+')
    await clickSigma()
    expect(typed()).toBe('6,4 =1+SUM(|')
    await clickSigma()
    expect(typed()).toBe('6,4 =1+SUM(|')
    await inBar(6, 5, '=2*')
    await clickSigma()
    expect(typed()).toBe('公式列 =2*SUM(|')
  })

  it('別的字打到一半：先收下', async () => {
    await show()
    await start(5, 1, '7')
    await clickSigma()
    expect([text(5, 1), typed()]).toEqual(['7', '5,1 =SUM(A1:A4|'])
    await key('Escape')
    await inBar(6, 1, '8')
    await clickSigma()
    expect(typed()).toBe('6,1 =SUM(A1:A5|')
    await key('Escape')
    expect(column(1)).toBe('1 2 3 4 7 8')
  })

  describe('Alt + =', () => {
    it.each(['Alt+=', 'Alt+≠'])('%s：帶入、再按一次收下', async (keys) => {
      await show()
      await click(cell(5, 2).element)
      expect(await key(keys)).toBe(true)
      expect(typed()).toBe('5,2 =SUM(B1:B4|')
      expect(await key(keys)).toBe(true)
      expect([typed(), text(5, 2)]).toEqual(['', '100'])
    })

    it('在公式列也可以：再按一次收下', async () => {
      await show()
      await click(cell(5, 2).element)
      await click(bar().element)
      expect(await key('Alt+=')).toBe(true)
      expect(typed()).toBe('5,2 =SUM(B1:B4|')
      await key('Escape')
      await inBar(5, 2, '=1+')
      await key('Alt+=')
      expect(typed()).toBe('公式列 =1+SUM(|')
      await key('Escape')
      // 不是公式的，先收下打到一半的
      await inBar(5, 1, '8')
      await key('Alt+=')
      expect([text(5, 1), typed()]).toEqual(['8', '5,1 =SUM(A1:A4|'])
    })

    it('按著 Ctrl、⌘ 的、別的鍵不管；唯讀、不算公式時留給瀏覽器', async () => {
      await show()
      await click(cell(5, 2).element)
      for (const keys of ['Ctrl+Alt+=', 'Meta+Alt+=', 'Alt+-', '=+Alt+ ']) expect([keys, await key(keys)]).toEqual([keys, false])
      expect(typed()).toBe('')
      for (const props of [{ editable: false }, { enableFormula: false }]) {
        w.unmount()
        await show(props)
        await click(cell(5, 2).element)
        expect(await key('Alt+=')).toBe(false)
        expect(typed()).toBe('')
      }
    })
  })

  describe('選了一塊', () => {
    it('最後一列空著：直接寫好每一欄的，算一步，選的不變', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      await show()
      await select([1, 1], [5, 2])
      await clickSigma()
      expect([column(1), column(2), typed(), selected(), sums()]).toEqual(['1 2 3 4 10', '10 20 30 40 100', '', 'A1:B5', 1])
      vi.advanceTimersByTime(100)
      expect(heard()).toBe('算好 2 格：A5:B5')
      api().undo()
      await settle()
      expect([column(1), column(2)]).toEqual(['1 2 3 4', '10 20 30 40'])
    })

    it('右邊、下面都空著：都寫，右下角是總計', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      await show()
      await select([1, 1], [5, 3])
      await key('Alt+=')
      expect([column(1), column(2), column(3)]).toEqual(['1 2 3 4 10', '10 20 30 40 100', '11 22 33 44 110'])
      vi.advanceTimersByTime(100)
      expect(heard()).toBe('算好 7 格：C1:C4、A5:C5')
    })

    it('都有內容：寫在下面，選起來看得到寫在哪裡', async () => {
      await show()
      await select([1, 1], [4, 2])
      await clickSigma()
      expect([text(5, 1), text(5, 2), selected()]).toEqual(['10', '100', 'A5:B5'])
    })

    it('選整欄：寫在最後一列有內容的下面；選整列：寫在右邊', async () => {
      await show({ rowCount: 100 })
      await click(head('col', 1).element)
      await click(head('col', 2).element, { shiftKey: true })
      await clickSigma()
      expect([text(5, 1), text(5, 2), selected()]).toEqual(['10', '100', 'A5:B5'])
      await click(head('row', 1).element)
      await clickSigma()
      expect([text(1, 3), selected()]).toEqual(['11', 'C1'])
    })

    it.each(['合計', ''])('合併的格子不會寫進去：找下一列（%s）', async (title) => {
      await show({ modelValue: [{ A: 1, B: 2 }, { A: 3, B: 4 }, { A: title }] })
      await select([3, 1], [3, 2])
      await click(w.get('button[aria-label^="合併"]').element)
      // 空的那一列也選進來：碰到合併的一角，整塊都算選到
      await select([1, 1], title ? [2, 2] : [3, 1])
      await clickSigma()
      expect([text(4, 1), text(4, 2), selected()]).toEqual(['4', '6', 'A4:B4'])
    })

    it('合併的數字算在它左上角的那一欄；算出空字串的公式不會被蓋掉', async () => {
      await show({ modelValue: [{ A: 5 }, {}, { A: 7, C: 1 }, { C: '=IF(TRUE,"","")' }] })
      await select([1, 1], [2, 2])
      await click(w.get('button[aria-label^="合併"]').element)
      await select([1, 1], [4, 2])
      await clickSigma()
      expect([text(4, 1), text(4, 2)]).toEqual(['12', ''])
      await select([3, 3], [4, 3])
      await clickSigma()
      expect([text(4, 3), text(5, 3), selected()]).toEqual(['', '1', 'C5'])
    })

    it('一個數字都沒有：從作用中的那一格開始打', async () => {
      await show()
      await select([6, 4], [7, 5])
      await clickSigma()
      expect(typed()).toBe('6,4 =SUM(|')
    })

    it('選了一塊的下面一列：各加上面的', async () => {
      await show()
      await select([5, 1], [5, 2])
      await clickSigma()
      expect([text(5, 1), text(5, 2), selected()]).toEqual(['10', '100', 'A5:B5'])
    })
  })

  it('唯讀的不能按；不算公式的沒有這兩個按鈕，也不提示函式', async () => {
    await show({ editable: false })
    expect((sigma().element as HTMLButtonElement).disabled).toBe(true)
    await click(cell(5, 1).element)
    await clickSigma()
    expect([typed(), sums()]).toEqual(['', 0])
    w.unmount()
    await show({ enableFormula: false })
    expect(w.findAll('[data-fx]')).toEqual([])
    await inBar(5, 1, '=SU')
    expect(w.text()).not.toContain('SUM')
    await inBar(5, 1, '=SUM(')
    expect(w.text()).not.toContain('number1')
  })
})

describe('fx 選函式', () => {
  it('列出來的都算得出來，沒有重複；項次用的 ROW 也在', async () => {
    await show()
    await click(w.get('[data-fx][aria-expanded]').element)
    const names = w.get('div[data-fx]').findAll('button .font-mono').map((el) => el.text())
    expect(names.filter((name, i) => !SUPPORTED_FUNCTIONS.includes(name) || names.indexOf(name) !== i)).toEqual([])
    expect(names).toContain('ROW')
  })

  const pick = async (name: string) => {
    await click(w.get('[data-fx][aria-expanded]').element)
    await click(w.get('div[data-fx]').findAll('button').find((b) => b.text().startsWith(name))!.element)
  }

  it('要算一串數字的，跟 Σ 一樣先帶入旁邊的', async () => {
    await show()
    await click(cell(5, 1).element)
    await pick('AVERAGE')
    expect(typed()).toBe('5,1 =AVERAGE(A1:A4|')
    await key('Enter')
    expect(text(5, 1)).toBe('2.5')
  })

  it('平均、最大的不把小計算進去', async () => {
    await show({ modelValue: [1, 2, '=SUM(A1:A2)'].map((A) => ({ A })) })
    await click(cell(4, 1).element)
    await pick('MAX')
    expect(typed()).toBe('4,1 =MAX(A1:A2|')
  })

  it('選了一塊的直接寫好；平均的不算右下角的總計', async () => {
    await show()
    await select([1, 1], [5, 3])
    await pick('MAX')
    expect([column(1), column(2), column(3)]).toEqual(['1 2 3 4 4', '10 20 30 40 40', '10 20 30 40'])
  })

  it('其他的函式：從作用中的那一格開始打，不猜', async () => {
    await show()
    await select([1, 3], [2, 3])
    await pick('IF')
    expect(typed()).toBe('1,3 =IF(|')
  })
})

describe('照那些數字的格式顯示', () => {
  it('Σ、自己打的都會；自己設過格式的不動', async () => {
    await show({ modelValue: [{ A: 1000, B: 2 }, { A: 2500, B: 3 }] })
    await format([1, 1], [2, 1], '#,##0.00')
    await click(cell(3, 1).element)
    await clickSigma()
    await clickSigma()
    expect(text(3, 1)).toBe('3,500.00')
    await start(4, 1, '=MAX(A1:A2)')
    await key('Enter')
    expect(text(4, 1)).toBe('2,500.00')
    await format([5, 1], [5, 1], '0')
    await start(5, 1, '=SUM(A1:A2)')
    await key('Enter')
    expect(text(5, 1)).toBe('3500')
    // 選了一塊的，各照各的
    await select([1, 1], [2, 2])
    await clickSigma()
    expect([text(6, 1), text(6, 2)]).toEqual(['3,500.00', '5'])
  })

  it('不是整條一個函式、格式不一樣、算個數的：照一般的寫；=A1 跟 A1 一樣', async () => {
    await show({ modelValue: [{ A: 1000, B: 0.5 }, { A: 2500, B: 0.25 }] })
    await format([1, 1], [2, 1], '#,##0')
    await format([1, 2], [2, 2], '0%')
    for (const [formula, shown] of [['=SUM(A1:A2)+1', '3501'], ['=SUM(A1:B2)', '3500.75'], ['=SUM(A1,B1)', '1000.5'], ['=COUNT(A1:A2)', '2'], ['=A1', '1,000'], ['=SUM(A1:A2)', '3,500'], ['=AVERAGE(B1:B2)', '37.50%']]) {
      await start(4, 4, formula)
      await key('Enter')
      expect([formula, text(4, 4)]).toEqual([formula, shown])
      await click(cell(4, 4).element)
      await key('Delete')
      api().undo()
      api().undo()
      await settle()
    }
  })

  it('工時加起來超過一天的照樣往上加', async () => {
    await show({ modelValue: TIMES })
    await select([1, 2], [3, 2])
    await clickSigma()
    expect(text(4, 2)).toBe('61:30')
    await select([1, 1], [3, 1])
    expect(strip()).toBe('平均值 08:00｜項目個數 3｜加總 24:00')
  })

  it('別張工作表的也照它的格式', async () => {
    await show({ modelValue: [{ A: 1000 }, { A: 2500 }] })
    await format([1, 1], [2, 1], '#,##0')
    api().addSheet()
    await settle()
    await start(1, 1, '=SUM(Sheet1!A1:A2)')
    await key('Enter')
    expect(text(1, 1)).toBe('3,500')
    await start(2, 1, '=SUM(NOPE!A1:A2)')
    await key('Enter')
    expect(text(2, 1)).toBe('#REF!')
  })

  it('Ctrl + Enter 一次寫好幾格的也是', async () => {
    await show({ modelValue: [{ A: 1000, B: 3000 }, { A: 2500, B: 4000 }] })
    await format([1, 1], [2, 2], '#,##0')
    await select([3, 1], [3, 2])
    await key('=')
    await type(now(), 'SUM(A1:A2)')
    await key('Ctrl+Enter')
    expect([text(3, 1), text(3, 2)]).toEqual(['3,500', '7,000'])
  })

  it('格式清單有累計時數', async () => {
    await show({ modelValue: [{ A: '=TIME(20,0,0)+TIME(20,0,0)' }] })
    await format([1, 1], [1, 1], 'hh:mm')
    expect(text(1, 1)).toBe('16:00')
    await format([1, 1], [1, 1], '[h]:mm')
    expect(text(1, 1)).toBe('40:00')
    expect(w.get('option[value="[h]:mm"]').text()).toBe('累計時數')
  })
})

describe('編輯框', () => {
  it('打字的時候填充控點收起來，不會浮在字的中間', async () => {
    await show()
    await click(cell(2, 1).element)
    expect(w.findAll('.fill-handle')).toHaveLength(1)
    await key('F2')
    expect(w.findAll('.fill-handle')).toHaveLength(0)
    await key('Escape')
    expect(w.findAll('.fill-handle')).toHaveLength(1)
  })

  it('最多長到表格看得到的右邊', async () => {
    await show()
    const grid = w.get<HTMLElement>('.excel-grid').element
    Object.defineProperty(grid, 'clientWidth', { value: 500 })
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return new DOMRect(this === grid ? 20 : 120, 0, 80, 24)
    })
    await click(cell(2, 1).element)
    await key('F2')
    expect(grid.style.getPropertyValue('--room')).toBe('400px')
    await key('Escape')
    grid.style.removeProperty('--room')
    // 直接打字開始的
    await type(now(), '5')
    expect(grid.style.getPropertyValue('--room')).toBe('400px')
  })
})
