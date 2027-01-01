import { describe, expect, it } from 'vitest'
import { amountOf, half, isLongCode, readTyped } from '@/components/library/excel/formula/typed'
import { formatValue } from '@/components/library/excel/values'

/** 手打的、貼上的內容是多少，照什麼格式顯示 */

/** 打的 → 多少、格式。照格式寫出來的要跟打的一樣 */
const LOOKS: [typed: string, n: number, format: string][] = [
  ['1,234', 1234, '#,##0'],
  ['-1,234.50', -1234.5, '#,##0.00'],
  ['1,234,567', 1234567, '#,##0'],
  ['12%', 0.12, '0%'],
  ['12.5%', 0.125, '0.0%'],
  ['-3%', -0.03, '0%'],
  ['1,200%', 12, '#,##0%'],
  ['NT$500', 500, '"NT$"#,##0'],
  ['NT$1,234.5', 1234.5, '"NT$"#,##0.0'],
  ['$5000', 5000, '"$"0'],
  ['-$20', -20, '"$"#,##0'],
  ['€9.90', 9.9, '"€"#,##0.00'],
  ['¥1,000', 1000, '"¥"#,##0'],
  ['00123', 123, '00000'],
  ['007', 7, '000'],
  ['2026/2/1', 46054, 'yyyy/m/d'],
  ['2026-02-01', 46054, 'yyyy-mm-dd'],
  ['8:30', 8.5 / 24, 'h:mm'],
  ['40:00', 40 / 24, '[h]:mm'],
]

describe('readTyped：數字', () => {
  it.each(LOOKS)('%s', (typed, n, format) => {
    const read = readTyped(typed)!
    expect(read.n).toBeCloseTo(n, 12)
    expect(read.format).toBe(format)
    expect(formatValue(read.n, format)).toBe(typed)
  })

  it.each([
    ['42', 42],
    ['-3.5', -3.5],
    ['+1', 1],
    ['.5', 0.5],
    ['5.', 5],
    ['0', 0],
    ['0.50', 0.5],
    ['1.50', 1.5],
    ['1e3', 1000],
    ['1E-5', 0.00001],
  ])('沒有特別樣子的：%s', (typed, n) => {
    expect(readTyped(typed)).toEqual({ n, format: '' })
  })

  it('百分比不會多出尾巴：12.3% 是 0.123，不是 0.12300000000000001', () => {
    expect([readTyped('12.3%')!.n, readTyped('7%')!.n, readTyped('29%')!.n]).toEqual([0.123, 0.07, 0.29])
  })

  it('括號是負數，要有千分位、小數點、貨幣符號；(1) 是編號', () => {
    expect(readTyped('(1,234)')).toEqual({ n: -1234, format: '#,##0' })
    expect(readTyped('( 12.5 )')).toEqual({ n: -12.5, format: '0.0' })
    expect(readTyped('(NT$500)')).toEqual({ n: -500, format: '"NT$"#,##0' })
    expect(['(1)', '(100)', '(-1,234)', '(1,234', '1,234)'].map(readTyped)).toEqual([null, null, null, null, null])
  })

  it('貨幣符號前後的正負號、空格', () => {
    expect(['NT$ 500', '$-20', '-$20', 'nt$500', 'US$3.5', 'HK$1,000', '£2', '₩1,000'].map((typed) => readTyped(typed)?.n)).toEqual([500, -20, -20, 500, 3.5, 1000, 2, 1000])
    // 兩個正負號、貨幣又百分比：不是數字
    expect(['-$-20', '$5%', '$', 'NT$', '-', '%', '.', ','].map(readTyped)).toEqual(Array(8).fill(null))
  })

  it('開著中文輸入法打的全形字、長的減號、前後的空白', () => {
    expect(['１２３', ' 42 ', '\u300042', '１，２３４', '１２．５％', '−5', '￥1,000', '（１，２３４）', '２０２６／２／１', '８：３０'].map((typed) => readTyped(typed)?.n)).toEqual([
      123, 42, 42, 1234, 0.125, -5, 1000, -1234, 46054, 8.5 / 24,
    ])
  })

  it.each(['12,34', '1,23', '1,2345', '1234,567', '0,123', ',123', '1,234,56', '3/4', '100元', '42 件', '5-', '1 000', '1.2.3', 'E5', '1e', '1e999', '1,000e3', 'abc', '', ' ', '２次', 'NaN', 'Infinity', '0x10', '--5', '+-5'])(
    '不是數字的照文字：%j',
    (typed) => {
      expect(readTyped(typed)).toBeNull()
    }
  )

  it('日期要寫全：2/1、2026/2、民國年是文字；不存在的日期也是', () => {
    expect(['2/1', '2026/2', '115/2/1', '2026/2/30', '2026/13/1', '1899/12/31', '8:60', '2026-02-01 24:00'].map(readTyped)).toEqual(Array(8).fill(null))
  })
})

describe('條碼、編號', () => {
  it('超過 15 位的數字是號碼，不是數量；13 位的還是數字', () => {
    expect(readTyped('123456789012345678')).toBeNull()
    expect(readTyped('1234567890123456')).toBeNull()
    expect(readTyped('123456789012345')).toEqual({ n: 123456789012345, format: '' })
    expect(readTyped('4710088410016')).toEqual({ n: 4710088410016, format: '' })
    // 前面補 0 的不算位數
    expect(readTyped('00000004710088410016')).toEqual({ n: 4710088410016, format: '0'.repeat(20) })
    expect([isLongCode('0000000000000001'), isLongCode('1'.repeat(16)), isLongCode('A'.repeat(16)), isLongCode('1'.repeat(15))]).toEqual([false, true, false, false])
  })

  it('硬要拿去算的還是算得出來，其他文字不行', () => {
    expect([amountOf('123456789012345678'), amountOf('１２３４５６７８９０１２３４５６'), amountOf('1,234'), amountOf('甲')]).toEqual([123456789012345680, 1234567890123456, 1234, null])
    expect([amountOf('12E4'), amountOf('99e999')]).toEqual([120000, null])
    // 空的、十六進位的不是數字
    expect(['', ' ', '0x10', 'Infinity'].map(amountOf)).toEqual([null, null, null, null])
  })

  it('12E4 是批號，不是 120000；只有一位的 1E5、有小數點、有正負號的是數字', () => {
    expect(['12E4', '12e4', '００1E2'].map(readTyped)).toEqual([null, null, null])
    expect(['1E5', '1.2E4', '12E+4', '-12E4'].map((typed) => readTyped(typed)?.n)).toEqual([100000, 12000, 120000, -120000])
  })
})

describe('讀過的記著', () => {
  it('同一份；記太多就從頭來，結果都一樣', () => {
    const first = readTyped('1,234')
    expect(readTyped('1,234')).toBe(first)
    for (let i = 0; i <= 20_000; i++) readTyped(`${i}.5`)
    expect(readTyped('1,234')).toEqual(first)
    expect(readTyped('1,234')).not.toBe(first)
  })
})

describe('half：全形換成半形', () => {
  it('英數字、標點、空格、彎引號；一個字換一個字，中文字不動', () => {
    expect(half('＝ＳＵＭ（Ａ１：Ａ３，“甲”）')).toBe('=SUM(A1:A3,"甲")')
    expect(half('一\u3000二')).toBe('一 二')
    expect(half('＝Ａ１')).toHaveLength(3)
  })
})
