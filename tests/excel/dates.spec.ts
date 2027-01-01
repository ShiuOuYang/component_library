import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addMonths,
  dateKind,
  dateToSerial,
  endOfMonth,
  formatSerial,
  isDateFormat,
  readDate,
  serialToParts,
} from '@/components/library/excel/formula/dates'
import { evaluateFormula, type FormulaSheet } from '@/components/library/excel/formula/formulaEngine'
import { formatValue, generalAlign } from '@/components/library/excel/values'

/**
 * 日期函式（第七批）。原本完全沒有日期：=TODAY() 是 #NAME?、TEXT 不認日期格式。
 * 數值以 Excel 1900 日期系統的序號為準（與 Excel / .xlsx 檔案互通）。
 */

function sheet(cells: Record<string, string | number>): FormulaSheet {
  const out: FormulaSheet = { cells: {} }
  for (const k in cells) out.cells[k] = { raw: cells[k] }
  return out
}
const EMPTY = sheet({})
const ev = (f: string, s: FormulaSheet = EMPTY) => evaluateFormula(f, s)

afterEach(() => {
  vi.useRealTimers()
})

describe('序號換算（與 Excel 相同）', () => {
  it.each([
    [1900, 1, 1, 1],
    [1900, 2, 28, 59],
    [1900, 3, 1, 61], // 60 是 Lotus 相容的假日期 1900-02-29
    [2000, 1, 1, 36526],
    [2026, 9, 28, 46293],
    [9999, 12, 31, 2958465],
  ])('%i-%i-%i → %i', (y, m, d, serial) => {
    expect(dateToSerial(y, m, d)).toBe(serial)
    const p = serialToParts(serial)
    expect([p.year, p.month, p.day]).toEqual([y, m, d])
  })

  it('月、日溢位會滾動；0~1899 年加 1900；超出範圍為 null', () => {
    expect(dateToSerial(2026, 13, 1)).toBe(dateToSerial(2027, 1, 1))
    expect(dateToSerial(2026, 3, 0)).toBe(dateToSerial(2026, 2, 28))
    expect(dateToSerial(26, 1, 1)).toBe(dateToSerial(1926, 1, 1))
    expect(dateToSerial(10000, 1, 1)).toBeNull()
  })

  it('序號 60 是 1900-02-29（Excel 的閏年 bug）', () => {
    expect(serialToParts(60)).toMatchObject({ year: 1900, month: 2, day: 29 })
  })

  it('時間是小數部分', () => {
    expect(serialToParts(46293.75)).toMatchObject({ hour: 18, minute: 0, second: 0 })
  })

  it('星期（0 = 週日）', () => {
    expect(serialToParts(46293).weekday).toBe(1) // 2026-09-28 是週一
  })
})

describe('readDate：打的日期、時間是哪一天、照什麼格式顯示', () => {
  it.each([
    ['2026-09-28', 46293, 'yyyy-mm-dd'],
    ['2026/9/28', 46293, 'yyyy/m/d'],
    ['2026/09/28', 46293, 'yyyy/mm/dd'],
    ['2026.9.8', 46273, 'yyyy.m.d'],
    ['2026年9月28日', 46293, 'yyyy"年"m"月"d"日"'],
    ['2026年02月01日', 46054, 'yyyy"年"mm"月"dd"日"'],
    ['2026-09-28 12:00', 46293.5, 'yyyy-mm-dd hh:mm'],
    ['2026/9/28 6:00', 46293.25, 'yyyy/m/d h:mm'],
    ['2026-09-28T18:00:00', 46293.75, 'yyyy-mm-dd"T"hh:mm:ss'],
    ['2026年9月28日 12:00', 46293.5, 'yyyy"年"m"月"d"日" hh:mm'],
    ['06:00', 0.25, 'hh:mm'],
    ['6:00', 0.25, 'h:mm'],
    ['18:00:00', 0.75, 'hh:mm:ss'],
    ['0:00', 0, 'h:mm'],
    ['24:00', 1, '[h]:mm'],
    ['36:00:00', 1.5, '[h]:mm:ss'],
    ['2400:00', 100, '[h]:mm'],
  ])('%s', (text, n, format) => {
    expect(readDate(text)).toEqual({ n, format })
    // 照格式寫出來跟打的一樣
    expect(formatSerial(n, format)).toBe(text)
  })

  it('月、日都兩位數的看不出有沒有補 0：用 - 的多半有，用 / 的沒有', () => {
    expect(['2026-12-30', '2026/12/30', '2026.12.30', '2026年12月30日'].map((text) => readDate(text)?.format)).toEqual(['yyyy-mm-dd', 'yyyy/m/d', 'yyyy.m.d', 'yyyy"年"m"月"d"日"'])
    // 有一個補了就看得出來
    expect(['2026/12/01', '2026-12-1'].map((text) => readDate(text)?.format)).toEqual(['yyyy/mm/dd', 'yyyy-m-d'])
  })

  it('前後、年月日之間有空白的也認得', () => {
    expect([' 2026-09-28 ', '2026 年 9 月 28 日', ' 6:00 '].map((text) => readDate(text)?.n)).toEqual([46293, 46293, 0.25])
  })

  it('幾點幾分幾秒都算進去', () => {
    const at = (typed: string) => readDate(typed)!.n
    expect(at('2026/2/1 8:30:15') - at('2026/2/1')).toBeCloseTo((8.5 * 3600 + 15) / 86400, 9)
    expect([at('8:30:15'), at('40:00:30')]).toEqual([expect.closeTo((8.5 * 3600 + 15) / 86400, 12), expect.closeTo((40 * 3600 + 30) / 86400, 12)])
  })

  it('不存在的日期不滾動，回傳 null；1900 年以前、幾分超過 59 的也是', () => {
    expect(['2026-02-30', '2025-02-29', '2026-13-01', '2026-0-1', '2026-1-0', '1899-12-31', '2026-09-28 24:00', '8:60', '8:30:60', '8:5', '12345:00', 'hello', ''].map(readDate)).toEqual(Array(13).fill(null))
    expect(readDate('2024-02-29')?.n).toBe(45351)
  })

  it('addMonths / endOfMonth 貼齊月底', () => {
    const jan31 = dateToSerial(2026, 1, 31)!
    expect(serialToParts(addMonths(jan31, 1)!)).toMatchObject({ month: 2, day: 28 })
    expect(serialToParts(endOfMonth(jan31, 1)!)).toMatchObject({ month: 2, day: 28 })
    expect(serialToParts(endOfMonth(jan31, -2)!)).toMatchObject({ year: 2025, month: 11, day: 30 })
    expect(addMonths(jan31, -12.9)).toBe(dateToSerial(2025, 1, 31))
  })

  /** ⚠️ 原本 1899 年當成 3799 年 */
  it('1900 年以前、9999 年以後的沒有', () => {
    const [first, last] = [dateToSerial(1900, 1, 31)!, dateToSerial(9999, 12, 31)!]
    expect([addMonths(first, -1), endOfMonth(first, -1), addMonths(first, -30000), addMonths(last, 1), endOfMonth(last, 1)]).toEqual([null, null, null, null, null])
    expect([ev('EDATE("1900/1/31",-1)'), ev('EOMONTH("1900/1/31",-1)')]).toEqual(['#NUM!', '#NUM!'])
  })
})

describe('日期格式', () => {
  it('isDateFormat', () => {
    expect(isDateFormat('yyyy-mm-dd')).toBe(true)
    expect(isDateFormat('hh:mm')).toBe(true)
    expect(isDateFormat('mm')).toBe(true)
    expect(isDateFormat('0.00')).toBe(false)
    expect(isDateFormat('#,##0')).toBe(false)
    expect(isDateFormat('"days"0')).toBe(false)
  })

  it('dateKind：哪一天，還是幾點、多久；引號裡的字不算', () => {
    expect(['yyyy-mm-dd', 'm/d', 'yyyy/m/d h:mm', 'mm', '"h"d'].map(dateKind)).toEqual(Array(5).fill('day'))
    expect(['h:mm', '[h]:mm:ss', 'mm:ss', '"d"h'].map(dateKind)).toEqual(Array(4).fill('time'))
    expect(['', '0.00', '"yyyy"0', '0\\d'].map(dateKind)).toEqual(Array(4).fill(null))
    // 顏色、哪一國的寫法不算
    expect(['[Red]0', '#,##0;[Red]-#,##0', '[$-404]0'].map(dateKind)).toEqual(Array(3).fill(null))
    expect(['[$-404]yyyy/m/d', '[Red]h:mm', '[Blue][h]:mm'].map(dateKind)).toEqual(['day', 'time', 'time'])
    expect([formatSerial(46054, '[$-404]yyyy/m/d'), formatSerial(1.5, '[Red][h]:mm')]).toEqual(['2026/2/1', '36:00'])
  })

  it('m 在 h 之後或 s 之前是分鐘，否則是月份', () => {
    expect(formatSerial(46293.5 + 5 / 1440, 'yyyy/m/d hh:mm')).toBe('2026/9/28 12:05')
    expect(formatSerial(46293.5 + 5 / 1440 + 7 / 86400, 'mm:ss')).toBe('05:07')
    expect(formatSerial(46293, 'mm')).toBe('09')
  })

  it('中括號裡的是累計：不會每 24 小時從 0 開始', () => {
    expect(formatSerial(40 / 24, 'hh:mm')).toBe('16:00')
    expect(formatSerial(40 / 24, '[h]:mm')).toBe('40:00')
    expect(formatSerial(8.5 / 24, '[hh]:mm')).toBe('08:30')
    expect(formatSerial(1.5, '[m]"分"')).toBe('2160分')
    expect(formatSerial(1.5 / 1440, '[s]')).toBe('90')
    expect(formatSerial(1.5 / 1440, '[m]:ss')).toBe('1:30')
    expect(isDateFormat('[h]:mm')).toBe(true)
    // 其他的中括號不是累計，跟 Excel 一樣不顯示
    expect(formatSerial(46293, '[$-404]d')).toBe('28')
  })

  it('累計的不會少一秒', () => {
    // 0.1 + 0.2 之類的誤差：7.7 小時 × 5
    expect(formatSerial((7.7 / 24) * 5, '[h]:mm')).toBe('38:30')
    // 13 / 1440 乘回去是 779.9999… 秒，不能變成 12 分
    expect(formatSerial(13 / 1440, '[h]:mm')).toBe('0:13')
    expect(formatSerial(13 / 1440, '[m]:ss')).toBe('13:00')
    expect(formatSerial(0.1 + 0.2, '[h]:mm:ss')).toBe('7:12:00')
  })

  it('yy、d、引號字面文字', () => {
    expect(formatSerial(46293, 'yy"年"m"月"d"日"')).toBe('26年9月28日')
  })
})

describe('日期函式', () => {
  it('DATE / YEAR / MONTH / DAY', () => {
    expect(ev('DATE(2026,9,28)')).toBe(46293)
    expect(ev('YEAR(46293)&"-"&MONTH(46293)&"-"&DAY(46293)')).toBe('2026-9-28')
    expect(ev('DATE(2026,14,1)')).toBe(ev('DATE(2027,2,1)'))
    expect(ev('DATE(10000,1,1)')).toBe('#NUM!')
  })

  it('日期文字可以直接當引數，也能參與運算', () => {
    expect(ev('YEAR("2026-09-28")')).toBe(2026)
    expect(ev('"2026-09-28"+7')).toBe(46300)
    expect(ev('A2-A1', sheet({ A1: '2026-09-01', A2: '2026-09-28' }))).toBe(27)
  })

  it('TIME / HOUR / MINUTE / SECOND / TIMEVALUE', () => {
    expect(ev('TIME(18,30,0)')).toBeCloseTo(0.7708333, 6)
    expect(ev('HOUR(TIME(18,30,15))&":"&MINUTE(TIME(18,30,15))&":"&SECOND(TIME(18,30,15))')).toBe('18:30:15')
    expect(ev('TIMEVALUE("06:00")')).toBe(0.25)
    expect(ev('TIME(-1,0,0)')).toBe('#NUM!')
  })

  it('DATEVALUE：只取日期部分；不合法是 #VALUE!', () => {
    expect(ev('DATEVALUE("2026-09-28 18:00")')).toBe(46293)
    expect(ev('DATEVALUE("2026-02-30")')).toBe('#VALUE!')
  })

  it('TODAY / NOW 用當地時間', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 8, 28, 18, 0, 0))
    expect(ev('TODAY()')).toBe(46293)
    expect(ev('NOW()')).toBe(46293.75)
  })

  it('WEEKDAY 三種類型', () => {
    // 2026-09-28 是週一
    expect(ev('WEEKDAY(46293)')).toBe(2)
    expect(ev('WEEKDAY(46293,2)')).toBe(1)
    expect(ev('WEEKDAY(46293,3)')).toBe(0)
    expect(ev('WEEKDAY(46293,9)')).toBe('#NUM!')
  })

  it('WEEKNUM', () => {
    expect(ev('WEEKNUM(DATE(2026,1,1))')).toBe(1)
    // 2026-01-04 是週日：週日起算時是第 2 週，週一起算時還在第 1 週
    expect(ev('WEEKNUM(DATE(2026,1,4))')).toBe(2)
    expect(ev('WEEKNUM(DATE(2026,1,4),2)')).toBe(1)
  })

  it('EDATE / EOMONTH', () => {
    expect(ev('EDATE(DATE(2026,1,31),1)')).toBe(ev('DATE(2026,2,28)'))
    expect(ev('EDATE(DATE(2024,1,31),1)')).toBe(ev('DATE(2024,2,29)'))
    expect(ev('EOMONTH(DATE(2026,9,15),0)')).toBe(ev('DATE(2026,9,30)'))
    expect(ev('EOMONTH(DATE(2026,9,15),-1)')).toBe(ev('DATE(2026,8,31)'))
  })

  it('DAYS', () => {
    expect(ev('DAYS("2026-12-25","2026-09-28")')).toBe(88)
  })

  it('DATEDIF 各單位', () => {
    const f = (u: string) => ev(`DATEDIF(DATE(2020,5,20),DATE(2026,9,28),"${u}")`)
    expect(f('Y')).toBe(6)
    expect(f('M')).toBe(76)
    expect(f('D')).toBe(ev('DATE(2026,9,28)-DATE(2020,5,20)'))
    expect(f('YM')).toBe(4)
    expect(f('MD')).toBe(8)
    expect(f('YD')).toBe(131)
    // 日還沒到不算一個月
    expect(ev('DATEDIF(DATE(2026,1,31),DATE(2026,2,28),"M")')).toBe(0)
    expect(ev('DATEDIF(DATE(2026,3,31),DATE(2026,3,1),"D")')).toBe('#NUM!')
    expect(ev('DATEDIF(1,2,"X")')).toBe('#NUM!')
  })

  it('NETWORKDAYS / WORKDAY：跳過週末與假日清單', () => {
    // 2026-09-28（一）到 2026-10-09（五）：兩週 10 個工作天
    expect(ev('NETWORKDAYS(DATE(2026,9,28),DATE(2026,10,9))')).toBe(10)
    // 國慶日 10/9 放假
    expect(ev('NETWORKDAYS(DATE(2026,9,28),DATE(2026,10,9),A1:A2)', sheet({ A1: '2026-10-09' }))).toBe(9)
    // 反過來算是負數
    expect(ev('NETWORKDAYS(DATE(2026,10,9),DATE(2026,9,28))')).toBe(-10)
    // 週五 + 1 個工作天 = 下週一
    expect(ev('WORKDAY(DATE(2026,10,2),1)')).toBe(ev('DATE(2026,10,5)'))
    expect(ev('WORKDAY(DATE(2026,10,5),-1)')).toBe(ev('DATE(2026,10,2)'))
    expect(ev('WORKDAY(DATE(2026,10,8),1,A1)', sheet({ A1: '2026-10-09' }))).toBe(ev('DATE(2026,10,12)'))
  })

  it('TEXT 支援日期格式', () => {
    expect(ev('TEXT(DATE(2026,9,28),"yyyy/mm/dd")')).toBe('2026/09/28')
    expect(ev('TEXT(TIME(8,5,0),"hh:mm")')).toBe('08:05')
    expect(ev('TEXT(-1,"yyyy")')).toBe('#VALUE!')
    // 數字格式照舊
    expect(ev('TEXT(1234.5,"#,##0.00")')).toBe('1,234.50')
  })
})

describe('儲存格顯示', () => {
  it('formatValue：日期格式套在序號或手打的日期文字上', () => {
    expect(formatValue(46293, 'yyyy-mm-dd')).toBe('2026-09-28')
    expect(formatValue('2026/9/28', 'yyyy-mm-dd')).toBe('2026-09-28')
    expect(formatValue('abc', 'yyyy-mm-dd')).toBe('abc')
    expect(formatValue(46293.5, 'yyyy-mm-dd hh:mm')).toBe('2026-09-28 12:00')
  })

  it('少了幾小時是負的；日期沒有負的，照原樣', () => {
    expect(formatValue(-1.5 / 24, 'h:mm')).toBe('-1:30')
    expect(formatValue(-1.5 / 24, '[h]:mm')).toBe('-1:30')
    expect(formatValue(-1, 'yyyy-mm-dd')).toBe(-1)
    // 最後一天是 9999-12-31
    expect([formatValue(2958465.5, 'yyyy-mm-dd'), formatValue(2958466, 'yyyy-mm-dd'), ev('YEAR(2958466)'), ev('TEXT(2958466,"yyyy")')]).toEqual(['9999-12-31', 2958466, '#NUM!', '#VALUE!'])
  })

  it('手打的日期靠右（與 Excel 一樣是日期值）', () => {
    expect(generalAlign('2026-09-28')).toBe('right')
    expect(generalAlign('2026-02-30')).toBe('left')
  })
})
