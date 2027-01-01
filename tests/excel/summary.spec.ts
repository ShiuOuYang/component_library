import { describe, expect, it } from 'vitest'
import { LIST_FUNCTIONS, SUMMARY, statsOf, type ExcelSummary, type Summary } from '@/components/library/excel/editor/summary'
import { useSheets } from '@/components/library/excel/editor/sheets'
import { cleanNumber } from '@/components/library/excel/formula/value'

/** 選了好幾格時下面顯示的平均值、個數、加總 */

/** 一欄打的內容，全部選起來算；numFmt 是每一格的格式 */
function summarize(typed: (string | number)[], numFmt = '', formulas = true): Summary {
  const book = useSheets('Sheet1', () => formulas)
  const [sheet] = book.sheets
  typed.forEach((raw, i) => book.put(sheet, i + 1, 1, raw === '' ? undefined : { raw, ...(numFmt && { style: { numFmt } }) }))
  return book.summarize(sheet, { rs: 1, re: Infinity, cs: 1, ce: Infinity })
}
const shown = (typed: (string | number)[], numFmt?: string, keys: readonly ExcelSummary[] = SUMMARY) =>
  statsOf(summarize(typed, numFmt), keys).map(({ key, text }) => `${key} ${text}`).join('｜')
const copies = (typed: (string | number)[], numFmt?: string, keys: readonly ExcelSummary[] = SUMMARY) =>
  statsOf(summarize(typed, numFmt), keys).map(({ copy }) => copy).join('｜')
const ALL: ExcelSummary[] = ['average', 'count', 'numbers', 'min', 'max', 'sum']

describe('算哪些', () => {
  it('打的數字、公式算出來的都算；文字只算個數；空的不算', () => {
    expect(shown([1, '2', '=A1+2', '甲', ''], '', ALL)).toBe('average 2｜count 4｜numbers 3｜min 1｜max 3｜sum 6')
  })

  it('只設了格式、沒有內容的不算一格', () => {
    const book = useSheets('Sheet1', () => true)
    const [sheet] = book.sheets
    book.put(sheet, 1, 1, { raw: '', style: { bold: true } })
    book.put(sheet, 2, 1, { style: { numFmt: '0%' } })
    book.put(sheet, 3, 1, { raw: 5 })
    expect(book.summarize(sheet, { rs: 1, re: 3, cs: 1, ce: 1 })).toMatchObject({ count: 1, numbers: 1, formats: new Set(['?']) })
  })

  it('照給的順序；有內容的不到兩格就不顯示', () => {
    expect(shown([1, 2], '', ['sum', 'min'])).toBe('sum 3｜min 1')
    expect([shown([1]), shown([]), shown([1, 2], '', [])]).toEqual(['', '', ''])
  })

  it('都是文字：只有個數', () => {
    expect(shown(['甲', '乙', '丙'])).toBe('count 3')
    expect(shown(['甲', '乙'], '', ALL)).toBe('count 2｜numbers 0')
  })

  it('有錯誤值、寫錯的公式：跟 =SUM() 一樣算不出來，說有幾格', () => {
    expect(shown([1, 2, '=1/0', '=NOPE()', '#N/A', '=SUM()'], '', ALL)).toBe('count 6｜numbers 2｜errors 4')
    // 不算公式的，= 開頭的只是文字
    expect(summarize(['=1/0', 1], '', false)).toMatchObject({ errors: 0, sum: 1 })
  })

  it.each([
    [['2026-09-28', '08:30', 1]],
    [['2026-09-28', '2026-09-30', '']],
    [['1,234', 'NT$500', '12.5%']],
    [['00123', '123456789012345678', '(1,234)']],
    [['="5"', '5', 2]],
    [['=TEXT(5,"0")', '=2+3', '甲']],
    [['TRUE', '=1=1', 3]],
    [['', ' ', 4]],
    [['1e3', '+2', '-1.5']],
    [['=""', 5, 6]],
  ])('跟 =SUM()、=COUNT() 看的一樣：%j', (typed) => {
    const book = useSheets('Sheet1', () => true)
    const [sheet] = book.sheets
    ;[...typed, '=SUM(A1:A3)', '=COUNT(A1:A3)'].forEach((raw, i) => book.put(sheet, i + 1, 1, { raw }))
    const { sum, numbers } = book.summarize(sheet, { rs: 1, re: 3, cs: 1, ce: 1 })
    expect([cleanNumber(sum), numbers]).toEqual([book.valueOf(sheet, 4, 1), book.valueOf(sheet, 5, 1)])
  })

  it('不算公式的，公式是文字', () => {
    expect(statsOf(summarize([1, '=A1'], '', false), SUMMARY).map(({ key }) => key)).toEqual(['average', 'count', 'sum'])
    expect(summarize([1, '=A1'], '', false)).toMatchObject({ count: 2, numbers: 1, sum: 1 })
  })
})

describe('怎麼寫', () => {
  it('沒有格式：千分位；平均值四位小數，小於 1 的四位有效數字；其他照實寫', () => {
    expect(shown([1000, 1037, 1074, 1111])).toBe('average 1,055.5｜count 4｜sum 4,222')
    expect(shown([1, 1, 2])).toBe('average 1.3333｜count 3｜sum 4')
    expect(shown([0.0001, 0.0002, 0.0002])).toBe('average 0.0001667｜count 3｜sum 0.0005')
    expect(shown([-0.5, 0.25])).toBe('average -0.125｜count 2｜sum -0.25')
    expect(shown([1234567890.123, 0], '', ['sum'])).toBe('sum 1,234,567,890.123')
  })

  it('小數加起來沒有尾巴', () => {
    expect(shown([0.1, 0.2], '', ['sum'])).toBe('sum 0.3')
  })

  it('每一格格式都一樣就照那個格式；整數的平均值多兩位小數', () => {
    expect(shown([1500, 2501], '#,##0')).toBe('average 2,000.50｜count 2｜sum 4,001')
    expect(shown([2, 3], '0')).toBe('average 2.50｜count 2｜sum 5')
    expect(shown([0.985, 0.97], '0.00%')).toBe('average 97.75%｜count 2｜sum 195.50%')
    expect(shown([0.99, 0.98], '0%', ['average', 'min', 'max'])).toBe('average 98.50%｜min 98%｜max 99%')
  })

  it('格式不一樣的照沒有格式的寫', () => {
    const book = useSheets('Sheet1', () => true)
    const [sheet] = book.sheets
    book.put(sheet, 1, 1, { raw: 1000, style: { numFmt: '#,##0.00' } })
    book.put(sheet, 2, 1, { raw: 0.5, style: { numFmt: '0%' } })
    // 文字的格式不管
    book.put(sheet, 3, 1, { raw: '甲', style: { numFmt: '0' } })
    expect(statsOf(book.summarize(sheet, { rs: 1, re: 3, cs: 1, ce: 1 }), ['sum'])[0].text).toBe('1,000.5')
    book.put(sheet, 2, 1, { raw: 500, style: { numFmt: '#,##0.00' } })
    expect(statsOf(book.summarize(sheet, { rs: 1, re: 3, cs: 1, ce: 1 }), ['sum'])[0].text).toBe('1,500.00')
  })

  it('日期：最早、最晚、平均；加起來沒有意義，不顯示', () => {
    expect(shown(['=DATE(2026,9,28)', '=DATE(2026,9,30)'], '', ALL)).toBe('average 2026-09-29｜count 2｜numbers 2｜min 2026-09-28｜max 2026-09-30')
  })

  /** ⚠️ 原本手打的 1,234、NT$500、2026/9/28、8:30 都不算數字，下面只有個數 */
  it('手打的千分位、百分比、貨幣：照打的樣子', () => {
    expect(shown(['1,234', '5,678'])).toBe('average 3,456.00｜count 2｜sum 6,912')
    expect(shown(['12%', '12.5%'])).toBe('average 12.3%｜count 2｜sum 24.5%')
    expect(shown(['NT$500', 'NT$1,500'])).toBe('average NT$1,000.00｜count 2｜sum NT$2,000')
    expect(shown(['1,234', '12%'], '', ['sum'])).toBe('sum 1,234.12')
  })

  it('一千以下的本來就不打逗號：跟 1,200 放在一起算同一種', () => {
    expect(shown(['1,200', '800'])).toBe('average 1,000.00｜count 2｜sum 2,000')
    expect(shown(['1,200.50', 799.5, 'NT$500'], '', ['sum'])).toBe('sum 2,500')
    expect(shown(['1,200', '56.5'], '', ['sum', 'min'])).toBe('sum 1,256.5｜min 56.5')
  })

  it('手打的日期、時間：最早、最晚、平均；時數加總', () => {
    expect(shown(['2026/9/28', '2026/9/30'], '', ALL)).toBe('average 2026/9/29｜count 2｜numbers 2｜min 2026/9/28｜max 2026/9/30')
    expect(shown(['10:15', '8:30', '9:00'], '', ['average', 'sum'])).toBe('average 9:15｜sum 27:45')
    expect(shown(['8:30', '9:00:30'], '', ['sum'])).toBe('sum 17:30:30')
  })

  /** 跟 =MAX(A1:A3) 一樣 */
  it('有些日期是打的，有些是公式算的：都算', () => {
    expect(shown(['2026/9/28', '=A1+2', '=A1+4'], '', ALL)).toBe('average 2026/9/30｜count 3｜numbers 3｜min 2026/9/28｜max 2026/10/2')
    expect(shown(['2026/9/28', '=A1+2', 5], '', ['numbers', 'max'])).toBe('numbers 2｜max 46,295')
  })

  it('手打的日期跟數字選在一起：標題列的日期不加進去', () => {
    expect(shown(['2026/9/28', 120, 80], '', ALL)).toBe('average 100｜count 3｜numbers 2｜min 80｜max 120｜sum 200')
    // 套了數字格式的日期就是數字
    expect(shown(['2026/9/28', 7], '0', ['sum'])).toBe('sum 46300')
  })

  it('時間：加起來超過一天的照樣往上加，不是從 0 點重來', () => {
    expect(shown(['=TIME(8,30,0)', '=TIME(9,0,0)', '=TIME(10,0,0)'], 'hh:mm')).toBe('average 09:10｜count 3｜sum 27:30')
    expect(shown(['=TIME(8,30,0)', '=TIME(20,0,0)'], '[h]:mm', ['sum'])).toBe('sum 28:30')
  })
})

describe('按一下複製的', () => {
  it('數字照原本的，貼到格子裡還是數字；日期、時間照顯示的', () => {
    expect(copies([1000, 1037, 1074, 1111])).toBe('1055.5｜4｜4222')
    expect(copies([1, 1, 2], '', ['average'])).toBe('1.33333333333333')
    expect(copies([0.985, 0.97], '0.00%', ['average'])).toBe('0.9775')
    expect(copies(['=DATE(2026,9,28)', '=DATE(2026,9,30)'], '', ['max'])).toBe('2026-09-30')
    expect(copies(['=TIME(20,0,0)', '=TIME(20,0,0)'], 'hh:mm', ['sum'])).toBe('40:00')
  })
})

describe('結果用什麼格式', () => {
  const format = (name: string, ...formats: string[]) => formats.map((one) => LIST_FUNCTIONS[name](one))

  it('加總、最大、最小跟那些數字一樣；平均值多留兩位小數；個數不用', () => {
    expect(format('SUM', '#,##0', '0%', '')).toEqual(['#,##0', '0%', ''])
    expect([...format('MIN', '#,##0', 'yyyy-mm-dd'), ...format('MAX', 'hh:mm')]).toEqual(['#,##0', 'yyyy-mm-dd', 'hh:mm'])
    expect(format('AVERAGE', '0', '#,##0', '0%', '0.00', 'yyyy-mm-dd', '')).toEqual(['0.00', '#,##0.00', '0.00%', '0.00', 'yyyy-mm-dd', ''])
    expect(format('MEDIAN', '0', '"NT$"#,##0', '0" 件"', '00000', 'h:mm')).toEqual(['0.00', '"NT$"#,##0.00', '0.00" 件"', '00000.00', 'h:mm'])
    expect([...format('COUNT', '#,##0'), ...format('COUNTA', '0%')]).toEqual(['', ''])
  })
})
