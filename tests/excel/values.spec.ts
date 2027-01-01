import { describe, expect, it } from 'vitest'
import { asNumber, compareKeys, formatValue, generalAlign, sortKey } from '@/components/library/excel/values'

describe('asNumber', () => {
  it('數字與數字字串', () => {
    expect(asNumber(42)).toBe(42)
    expect(asNumber('42')).toBe(42)
    expect(asNumber('-3.5')).toBe(-3.5)
    expect(asNumber('1e3')).toBe(1000)
  })

  /** ⚠️ 原本只認得 42 這種：1,234 靠左、套不上格式、照文字排序、加不起來 */
  it('打在格子裡算數字的都是：千分位、百分比、貨幣、日期、時間、前後有空白的（見 typed.spec.ts）', () => {
    expect([' 42', '1,234', '12.5%', 'NT$500', '(1,234)', '00123', '2026/9/28', '6:00'].map(asNumber)).toEqual([42, 1234, 0.125, 500, -1234, 123, 46293, 0.25])
  })

  it('夾雜文字的、條碼、空的不是數字', () => {
    expect(['42 件', '123456789012345678', '3/4', '', ' '].map(asNumber)).toEqual([null, null, null, null, null])
    expect([undefined, null, true, {}].map(asNumber)).toEqual([null, null, null, null])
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

  it('打的有自己的樣子：套了格式照格式', () => {
    expect(formatValue('1,234', '0.00')).toBe('1234.00')
    expect(formatValue('12.5%', '0.000')).toBe('0.125')
    expect(formatValue('NT$500', '#,##0.0')).toBe('500.0')
    expect(formatValue('00123', '0')).toBe('123')
    expect(formatValue('123', '00000')).toBe('00123')
    expect(formatValue('2026/9/28', '0')).toBe('46293')
  })

  /** ⚠️ 原本用 toFixed，1.005 變成 1.00、-2.5 變成 -2 */
  it('四捨五入跟 Excel 一樣', () => {
    expect([formatValue(1.005, '0.00'), formatValue(-2.5, '0'), formatValue('0.285', '0%'), formatValue(-0.001, '0.00')]).toEqual(['1.01', '-3', '29%', '0.00'])
  })

  it('文字、條碼不受數字格式影響；看不懂的格式照原樣', () => {
    expect(formatValue('蘋果', '0.00')).toBe('蘋果')
    expect(formatValue('123456789012345678', '#,##0')).toBe('123456789012345678')
    expect([formatValue('1,234', 'General'), formatValue(5, '# ?/?')]).toEqual(['1,234', 5])
  })

  it('不是哪一天的數字套日期格式，照原樣', () => {
    expect([formatValue(-1, 'yyyy/m/d'), formatValue(2958466, 'yyyy/m/d'), formatValue(2958465.5, 'yyyy/m/d')]).toEqual([-1, 2958466, '9999/12/31'])
  })

  it('沒有格式的小數，後面的尾巴不顯示', () => {
    expect([formatValue(0.1 + 0.2, undefined), formatValue(0.1 + 0.2, ''), formatValue('0.30000000000000004', '')]).toEqual([0.3, 0.3, '0.30000000000000004'])
  })

  it('沒有格式時原樣回傳', () => {
    expect(formatValue('42', undefined)).toBe('42')
  })
})

describe('generalAlign（Excel 通用格式）', () => {
  it('數字靠右（包含手打的數字字串）', () => {
    expect(generalAlign(42)).toBe('right')
    expect(generalAlign('42')).toBe('right')
    expect(['1,234', '12.5%', 'NT$500', '2026/9/28', '8:30', '00123'].map((v) => generalAlign(v))).toEqual(Array(6).fill('right'))
  })

  it('已經知道是不是數字的照那個：公式算出來的文字 "5" 靠左', () => {
    expect([generalAlign('5', null), generalAlign('甲', 5), generalAlign('TRUE', null)]).toEqual(['left', 'right', 'center'])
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

  /** ⚠️ 原本當成文字：1,000 排在 200 前面，NT$90 排在 NT$1,000 後面 */
  it('千分位、百分比、貨幣照大小；條碼照文字', () => {
    expect(sort(['1,000', '200', '95%', '-5', '(1,234)'])).toEqual(['(1,234)', '-5', '95%', '200', '1,000'])
    expect(sort(['NT$1,000', 'NT$90', 'NT$500'])).toEqual(['NT$90', 'NT$500', 'NT$1,000'])
    expect(sort(['123456789012345679', '123456789012345678', 5])).toEqual([5, '123456789012345678', '123456789012345679'])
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
