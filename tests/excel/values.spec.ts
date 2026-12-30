import { describe, expect, it } from 'vitest'
import { asNumber, compareKeys, formatValue, generalAlign, sortKey } from '@/components/library/excel/values'

describe('asNumber', () => {
  it('數字與數字字串', () => {
    expect(asNumber(42)).toBe(42)
    expect(asNumber('42')).toBe(42)
    expect(asNumber('-3.5')).toBe(-3.5)
    expect(asNumber('1e3')).toBe(1000)
  })

  it('夾雜文字、前後空白、空字串都不是數字', () => {
    expect(asNumber('42 件')).toBeNull()
    expect(asNumber(' 42')).toBeNull()
    expect(asNumber('')).toBeNull()
  })

  it('NaN / Infinity 不算數字', () => {
    expect(asNumber(Number.NaN)).toBeNull()
    expect(asNumber(Infinity)).toBeNull()
  })
})

describe('formatValue', () => {
  /** ⚠️ 原本格式只套在 number 上，手打的 "42" 套 0.00 還是 42 */
  it('手打的數字字串也套用格式', () => {
    expect(formatValue('42', '0.00')).toBe('42.00')
    expect(formatValue(42, '0.00')).toBe('42.00')
  })

  it('各種格式', () => {
    expect(formatValue('1234.5', '#,##0')).toBe('1,235')
    expect(formatValue('1234.5', '#,##0.00')).toBe('1,234.50')
    expect(formatValue('0.256', '0%')).toBe('26%')
    expect(formatValue('0.256', '0.00%')).toBe('25.60%')
    expect(formatValue('2.5', '0.0')).toBe('2.5')
  })

  it('文字不受數字格式影響', () => {
    expect(formatValue('蘋果', '0.00')).toBe('蘋果')
  })

  it('沒有格式時原樣回傳', () => {
    expect(formatValue('42', undefined)).toBe('42')
  })
})

describe('generalAlign（Excel 通用格式）', () => {
  it('數字靠右（包含手打的數字字串）', () => {
    expect(generalAlign(42)).toBe('right')
    expect(generalAlign('42')).toBe('right')
  })

  it('文字靠左', () => {
    expect(generalAlign('蘋果')).toBe('left')
    expect(generalAlign('42 件')).toBe('left')
  })

  it('錯誤值與布林值置中', () => {
    expect(generalAlign('#REF!')).toBe('center')
    expect(generalAlign('#DIV/0!')).toBe('center')
    expect(generalAlign('TRUE')).toBe('center')
  })
})


describe('sortKey、compareKeys（Excel 排序規則）', () => {
  const sort = (vals: (string | number)[], dir: 'asc' | 'desc' = 'asc') =>
    [...vals].sort((a, b) => compareKeys(sortKey(a), sortKey(b), dir))

  /** ⚠️ 原本 Number('') 是 0，空白被排在負數與正數之間 */
  it('空白永遠排最後（升冪）', () => {
    expect(sort([3, '', -1, '2'])).toEqual([-1, '2', 3, ''])
  })

  it('空白永遠排最後（降冪也一樣）', () => {
    expect(sort([3, '', -1, '2'], 'desc')).toEqual([3, '2', -1, ''])
  })

  it('型別順序：數字 < 文字 < 布林 < 錯誤值', () => {
    expect(sort(['#N/A', 'TRUE', 'zebra', 5, 'FALSE', 'apple'])).toEqual([5, 'apple', 'zebra', 'FALSE', 'TRUE', '#N/A'])
  })

  it('降冪時型別順序整個反過來', () => {
    expect(sort(['apple', 5, '#N/A'], 'desc')).toEqual(['#N/A', 'apple', 5])
  })

  it('文字不分大小寫', () => {
    expect(sort(['cherry', 'Banana', 'apple'])).toEqual(['apple', 'Banana', 'cherry'])
    expect(sort(['b', 'A', 'a', 'B'])).toEqual(['A', 'a', 'b', 'B'])
  })

  it('數字字串以數值比較（10 排在 9 後面，不是字典序）', () => {
    expect(sort(['10', '9', '100'])).toEqual(['9', '10', '100'])
  })

  it('FALSE 在 TRUE 前面，不分大小寫；錯誤值不分先後', () => {
    expect(sort(['true', 'FALSE', 'TRUE', 'false'])).toEqual(['FALSE', 'false', 'true', 'TRUE'])
    expect(sort(['TRUE', 'FALSE'], 'desc')).toEqual(['TRUE', 'FALSE'])
    expect(sort(['#REF!', '#N/A', '#DIV/0!'])).toEqual(['#REF!', '#N/A', '#DIV/0!'])
  })

  /** ⚠️ 原本照文字比：2026/10/1 排在 2026/2/1 前面，10:15 排在 8:30 前面 */
  it('手打的日期、時間照先後；跟公式算出來的日期（數字）排在一起', () => {
    expect(sort(['2026/10/1', '2026-02-01', '2026/9/5 08:00', '2026/9/5'])).toEqual(['2026-02-01', '2026/9/5', '2026/9/5 08:00', '2026/10/1'])
    expect(sort(['10:15', '8:30', '9:05'])).toEqual(['8:30', '9:05', '10:15'])
    // 46023 是 2026/1/1
    expect(sort(['2026/1/2', 46023, '2025/12/31'], 'desc')).toEqual(['2026/1/2', 46023, '2025/12/31'])
    // 不是日期的照文字
    expect(sort(['2026/13/1', 'A-1', '2026/1/1'])).toEqual(['2026/1/1', '2026/13/1', 'A-1'])
  })
})
