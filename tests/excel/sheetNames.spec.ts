import { describe, expect, it } from 'vitest'
import { copyName, givenName, nextName } from '@/components/library/excel/editor/sheetNames'

/** 31 個字：Excel 最多就這麼長 */
const LONG = 'x'.repeat(31)

describe('新增一張：nextName', () => {
  it('結尾是數字的接著往下編，跳過有人用的（不分大小寫）；不是數字的從 2 開始', () => {
    expect(nextName('Sheet1', [])).toBe('Sheet1')
    expect(nextName('Sheet1', ['Sheet1'])).toBe('Sheet2')
    expect(nextName('Sheet1', ['sheet1', 'SHEET2', 'Sheet4'])).toBe('Sheet3')
    expect(nextName('資料', ['資料'])).toBe('資料2')
    expect(nextName('Lot9', ['Lot9'])).toBe('Lot10')
    expect(nextName('2026', ['2026'])).toBe('2027')
  })

  it('Excel 不收的字換成空格；什麼都不剩的叫 Sheet1', () => {
    expect(nextName('2026/01', ['2026 01'])).toBe('2026 2')
    expect(nextName('', ['Sheet1'])).toBe('Sheet2')
    expect(nextName('?*', [])).toBe('Sheet1')
  })

  it('加上編號還是不超過 31 個字：剪短的是前面', () => {
    expect(nextName(LONG, [LONG])).toBe(`${'x'.repeat(30)}2`)
    const last = `${'x'.repeat(30)}9`
    expect(nextName(last, [last])).toBe(`${'x'.repeat(29)}10`)
  })
})

describe('改名：givenName', () => {
  it('照打的；Excel 不收的字換成空格，頭尾的空白、單引號拿掉，最多 31 個字', () => {
    expect(givenName('  一月 ', [])).toBe('一月')
    expect(givenName('2026/01', [])).toBe('2026 01')
    expect(givenName(`'Data'`, [])).toBe('Data')
    expect(givenName('y'.repeat(40), [])).toBe('y'.repeat(31))
  })

  it('有別張在用的後面加 _2、_3（不分大小寫），還是不超過 31 個字', () => {
    expect(givenName('Data', ['data'])).toBe('Data_2')
    expect(givenName('Data', ['data', 'DATA_2'])).toBe('Data_3')
    expect(givenName('2026/01', ['2026 01'])).toBe('2026 01_2')
    expect(givenName(LONG, [LONG])).toBe(`${'x'.repeat(29)}_2`)
  })

  it('沒有一個字能用的是空字串：名稱不改', () => {
    for (const text of ['', '   ', '/', `' '`, '[]:*?/\\']) expect(givenName(text, ['Sheet1'])).toBe('')
  })
})

describe('複製一張：copyName', () => {
  it('後面加 (2)；再複製哪一張都接著編', () => {
    expect(copyName('Data', ['Data'])).toBe('Data (2)')
    expect(copyName('Data', ['Data', 'data (2)'])).toBe('Data (3)')
    expect(copyName('Data (2)', ['Data', 'Data (2)'])).toBe('Data (3)')
    // 前面那張已經刪掉：空出來的可以用
    expect(copyName('Data (3)', ['Data', 'Data (3)'])).toBe('Data (2)')
  })

  it('括號裡不是編號的是名稱的一部分；加上去還是不超過 31 個字', () => {
    expect(copyName('Data (舊)', ['Data (舊)'])).toBe('Data (舊) (2)')
    expect(copyName(LONG, [LONG])).toBe(`${'x'.repeat(27)} (2)`)
  })
})
