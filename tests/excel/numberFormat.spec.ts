import { describe, expect, it } from 'vitest'
import { commonFormat, formatNumber, plainLook, roundHalfAway } from '@/components/library/excel/formula/numberFormat'
import { readTyped } from '@/components/library/excel/formula/typed'

describe('formatNumber：照格式寫數字', () => {
  it.each([
    [1234.5, '0', '1235'],
    [1234.5, '#,##0', '1,235'],
    [1234.5, '#,##0.00', '1,234.50'],
    [0.256, '0%', '26%'],
    [0.256, '0.00%', '25.60%'],
    [7, '00000', '00007'],
    [0.5, '#.##', '.5'],
    [0, '#', ''],
    [5, '#.##', '5'],
    [5, '.00', '5.00'],
    [0.25, '.00', '.25'],
    [1234, '#,###', '1,234'],
    [-1234, '#,##0', '-1,234'],
    [500, '"NT$"#,##0', 'NT$500'],
    [-500, '"NT$"#,##0', '-NT$500'],
    [3, '0" 件"', '3 件'],
    [3, '0\\!', '3!'],
    [3, '$0', '$3'],
  ])('%d 套 %s → %s', (n, format, text) => {
    expect(formatNumber(n, format)).toBe(text)
  })

  it('四捨五入跟 Excel 一樣：1.005 → 1.01、-2.5 → -3', () => {
    expect([formatNumber(1.005, '0.00'), formatNumber(-2.5, '0'), formatNumber(2.5, '0'), formatNumber(0.285, '0%')]).toEqual(['1.01', '-3', '3', '29%'])
    expect([roundHalfAway(1.005, 2), roundHalfAway(-2.5, 0), roundHalfAway(1234.5, -2), roundHalfAway(0.1 + 0.2, 1)]).toEqual([1.01, -3, 1200, 0.3])
  })

  it('捨成 0 的負數沒有負號', () => {
    expect([formatNumber(-0.001, '0.00'), formatNumber(-0.4, '0')]).toEqual(['0.00', '0'])
  })

  it('看不懂的格式是 null；小數位數、補 0 再長也不會丟錯', () => {
    expect(['yyyy', 'General', '', '"abc"', '0E+00', '# ?/?', '[>100]0', '0@', '0E+00;-0'].map((format) => formatNumber(5, format))).toEqual(Array(9).fill(null))
    // 引號裡的是一般的字
    expect(formatNumber(5, '"[?]"0";"')).toBe('[?]5;')
    expect(formatNumber(1, `0.${'0'.repeat(150)}`)).toBe(`1.${'0'.repeat(20)}`)
    expect(formatNumber(1, '0'.repeat(200))).toBe('1'.padStart(21, '0'))
  })
})

describe('正數、負數、零分開寫', () => {
  const shown = (format: string) => [5, -5, 0].map((n) => formatNumber(n, format))

  /** ⚠️ 原本不認得：TEXT(A1,"+0;-0") 只是一個數字 */
  it.each([
    ['+0;-0', ['+5', '-5', '+0']],
    ['+0.0;-0.0;0', ['+5.0', '-5.0', '0']],
    ['#,##0;(#,##0)', ['5', '(5)', '0']],
    ['#,##0_);(#,##0)', ['5 ', '(5)', '0 ']],
    ['0;;', ['5', '', '']],
    ['0;-0;"-"', ['5', '-5', '-']],
    ['"賺 "0;"賠 "0', ['賺 5', '賠 5', '賺 0']],
    ['";"0;-0', [';5', '-5', ';0']],
    ['General;(General)', ['5', '(5)', '0']],
    ['[Red]0;[Color 10]-0', ['5', '-5', '0']],
    ['* 0', ['5', '-5', '0']],
    ['0;yyyy', ['5', 'yyyy', '0']],
  ])('%s', (format, texts) => {
    expect(shown(format)).toEqual(texts)
  })
})

describe('commonFormat：幾種格式其實是同一種的話，照哪一個', () => {
  it('一樣的照它；小數位數不一樣的照多的', () => {
    expect(commonFormat(['0%', '0%'])).toBe('0%')
    expect(commonFormat(['0%', '0.0%', '0%'])).toBe('0.0%')
    expect(commonFormat(['#,##0.00', '#,##0'])).toBe('#,##0.00')
    expect(commonFormat(new Set(['"NT$"#,##0']))).toBe('"NT$"#,##0')
  })

  it('不同種的、沒有格式的是空的', () => {
    expect([commonFormat(['0%', '#,##0']), commonFormat(['#,##0', '']), commonFormat(['', '']), commonFormat([]), commonFormat(['"NT$"0', '"US$"0'])]).toEqual(['', '', '', '', ''])
  })

  it('沒有格式的：一千以下看不出有沒有千分位，跟有的放在一起算同一種', () => {
    const common = (...figures: (string | number)[]) => commonFormat(figures.map((one) => (typeof one === 'number' ? plainLook(one) : one)))
    expect([common('#,##0', 800), common(800, '#,##0', -5), common('#,##0', 56.5, 0.125), common('#,##0.00', 800)]).toEqual(['#,##0', '#,##0', '#,##0.000', '#,##0.00'])
    // 上千的沒打逗號、除不盡的、太小的：不同種
    expect([common('#,##0', 1000), common('#,##0', -1000), common('#,##0', 10 / 3), common('#,##0', 1e-7)]).toEqual(['', '', '', ''])
    // 0.30000000000000004 是 0.3
    expect(common('#,##0', 0.1 + 0.2)).toBe('#,##0.0')
    // 別的格式、都沒有格式的
    expect([common('0%', 5), common('"NT$"#,##0', 500), common(1, 2.5), common('yyyy/m/d', 5), common(5, 'yyyy/m/d')]).toEqual(['', '', '', '', ''])
  })

  it('日期照第一個；時間有秒的照有秒的；日期跟時間不是同一種', () => {
    expect(commonFormat(['yyyy/m/d', 'yyyy-mm-dd'])).toBe('yyyy/m/d')
    expect(commonFormat(['yyyy/m/d', 'yyyy/m/d hh:mm:ss'])).toBe('yyyy/m/d')
    expect(commonFormat(['h:mm', 'hh:mm:ss', 'hh:mm'])).toBe('hh:mm:ss')
    expect(commonFormat(['h:mm', '[h]:mm'])).toBe('h:mm')
    expect(commonFormat(['[h]:mm', 'hh:mm'])).toBe('[h]:mm')
    expect(commonFormat(['yyyy/m/d', 'h:mm'])).toBe('')
    expect(commonFormat(['h:mm', '0'])).toBe('')
    expect(commonFormat(['0', 'h:mm'])).toBe('')
  })

  it('有沒有補 0：兩位數的看不出來，照看得出來的那一個', () => {
    const common = (...typed: string[]) => commonFormat(typed.map((one) => readTyped(one)!.format))
    expect(common('2026/12/25', '2027/01/01')).toBe('yyyy/mm/dd')
    expect(common('2026-12-25', '2027-1-1')).toBe('yyyy-m-d')
    expect(common('10:15', '8:30')).toBe('h:mm')
    expect(common('10:15', '08:30')).toBe('hh:mm')
    expect(common('2026/12/25 10:15', '2026/12/26 11:15')).toBe('yyyy/m/d hh:mm')
  })
})
