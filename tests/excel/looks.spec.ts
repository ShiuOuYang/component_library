import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSheets } from '@/components/library/excel/editor/sheets'
import { parseRef } from '@/components/library/excel/formula/cellRef'

/** 手打的 1,234、2026/2/1、00123、條碼在公式裡是什麼；算出來的照什麼樣子顯示 */

type Typed = string | number | [raw: string | number, numFmt: string]

/** 打好這些格子，再打一條公式，看到的是什麼 */
function open(cells: Record<string, Typed>) {
  const book = useSheets('Sheet1', () => true)
  const [sheet] = book.sheets
  const put = (ref: string, typed: Typed) => {
    const { r, c } = parseRef(ref)
    const [raw, numFmt] = Array.isArray(typed) ? typed : [typed]
    book.put(sheet, r, c, { raw, ...(numFmt && { style: { numFmt } }) })
    return { r, c }
  }
  for (const ref in cells) put(ref, cells[ref])
  const show = (...typed: Typed[]) => {
    const seen = typed.map((one) => {
      const { r, c } = put('Z99', one)
      return String(book.textOf(sheet, r, c))
    })
    return seen.length > 1 ? seen : seen[0]
  }
  const align = (typed: Typed) => {
    const { r, c } = put('Z99', typed)
    return book.alignOf(sheet, r, c)
  }
  return { show, align }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 8, 28, 18, 0, 0))
})
afterEach(() => {
  vi.useRealTimers()
})

describe('千分位、百分比、貨幣', () => {
  const { show, align } = open({ A1: '1,234', A2: '12.5%', A3: 'NT$500', A4: '(1,000)', A5: '１２３', A6: ' 42 ', A7: '缺料', B1: '1,500', B2: '1,500.5' })

  /** ⚠️ 原本是文字：加起來是 0，算下去是 #VALUE! */
  it('拿去算是數字', () => {
    expect(show('=A1+1', '=A2*200', '=A3*2', '=A1+A4', '=-A3', '=A5+A6')).toEqual(['1235', '25', '1000', '234', '-500', '165'])
    expect(show('=SUM(A1:A7)', '=COUNT(A1:A7)', '=MAX(A1:A7)', '=AVERAGE(A1,A3)', '=A1>999', '=A1>A3')).toEqual(['899.125', '6', '1234', '867', 'TRUE', 'TRUE'])
    expect(show('=SUMIF(A1:A7,">100")', '=COUNTIF(A1:A7,1234)', '=COUNTIF(A1:A7,"1,234")', '=ROUND(B2,0)')).toEqual(['1857', '1', '1', '1501'])
    expect(show('=ISNUMBER(A1)', '=ISTEXT(A1)', '=ISNUMBER(A7)', '=MATCH(1234,A1:A7,0)', '=SUMPRODUCT(A1:A2,B1:B2)')).toEqual(['TRUE', 'FALSE', 'FALSE', '1', '1851187.5625'])
  })

  it('接成文字照打的；直接帶過來也是', () => {
    expect(show('=A1&" 片"', '=A3&"/"&A2', '=LEN(A3)', '=LEFT(A1,2)', '=CONCAT(A1:A3)')).toEqual(['1,234 片', 'NT$500/12.5%', '6', '1,', '1,23412.5%NT$500'])
    expect(show('=A1', '=IF(A1>0,A2,"")', '=INDEX(A1:A3,3)', '=IFERROR(A3,0)', '=VLOOKUP(1234,A1:B1,2,FALSE)')).toEqual(['1,234', '12.5%', 'NT$500', 'NT$500', '1,500'])
  })

  it('公式裡的文字也一樣：VALUE("1,234")、"5%"+0', () => {
    expect(show('=VALUE("1,234")', '=VALUE("NT$500")', '=VALUE(" 42 ")', '="5%"+0', '="1,000"*2', '=VALUE("缺料")', '="缺料"+1')).toEqual(['1234', '500', '42', '0.05', '2000', '#VALUE!', '#VALUE!'])
  })

  /** ⚠️ 原本 =SUM(A1,A7) 的 A7 是文字時整條是 #VALUE!；=SUM(A1:A7) 不會 */
  it('單獨指著一格文字的跟範圍一樣略過；直接寫在公式裡的文字還是 #VALUE!', () => {
    expect(show('=SUM(A1,A7)', '=AVERAGE(A7,A3)', '=MAX(A7,A3)', '=COUNT(A7,A3)', '=SUM(A1,"缺料")', '=A7+1')).toEqual(['1234', '500', '500', '1', '#VALUE!', '#VALUE!'])
    expect(show('=SUM(A1,"3",TRUE)', '=SUM(A9,A1)')).toEqual(['1238', '1234'])
  })

  it('跟文字比：打成 1,234 的是同一個，"1234" 是文字（跟一般的數字一樣）', () => {
    expect(show('=A1="1,234"', '=A1="1234"', '=A1="NT$1,234"')).toEqual(['TRUE', 'FALSE', 'TRUE'])
  })

  it('是不是 0：0%、NT$0 是沒有', () => {
    const { show: rate } = open({ A1: '0%', A2: '1,234', A3: 'NT$0' })
    expect(rate('=IF(A1,"有","沒有")', '=IF(A2,"有","沒有")', '=NOT(A3)', '=AND(A1:A2)', '=OR(A1:A2)', '=AND(A2:A2,A2)')).toEqual(['沒有', '有', 'TRUE', 'FALSE', 'TRUE', 'TRUE'])
  })

  it('範圍裡有錯誤值：先遇到的那一個；一格是 TRUE、算出來的文字 "5" 不算數字', () => {
    const { show: other } = open({ A1: '#N/A', A2: '=1/0', B1: 'TRUE', B2: '="5"' })
    expect(other('=SUM(A1:A2)', '=SUM(A2,A1)', '=COUNT(B1)', '=COUNT(B2)', '=COUNT(TRUE,"5")')).toEqual(['#N/A', '#DIV/0!', '0', '0', '2'])
  })

  it('靠右；公式算出來的文字、寫錯的公式靠左', () => {
    expect(['1,234', 'NT$500', '=A1', '=A1+1', '=A1&""', '="5"', '=1+', '缺料', '=1=1', '=1/0'].map(align)).toEqual(['right', 'right', 'right', 'right', 'left', 'left', 'left', 'left', 'center', 'center'])
  })

  it('指定了格式的照格式；公式算出來的文字不套', () => {
    expect(show(['1,234', '0.00'], ['=A1', '0.00'], ['=A1+1', '#,##0'], ['="5"', '0.00'], ['=A2', '0'], ['12.5%', '0.0'])).toEqual(['1234.00', '1234.00', '1,235', '5', '0', '0.1'])
  })
})

describe('前面補 0 的編號', () => {
  const { show } = open({ A1: '00123', A2: '00124', A3: 123, B1: '甲', B2: '乙', B3: '丙' })

  it('接成文字、截一段照打的；拿去算是數字', () => {
    expect(show('=A1&"-1"', '=LEFT(A1,2)', '=LEN(A1)', '=A1', '=A1+1', '=SUM(A1:A3)')).toEqual(['00123-1', '00', '5', '00123', '124', '370'])
  })

  it('打 "00123" 或 123 都對得到', () => {
    expect(show('=A1="00123"', '=A1=123', '=A1=A3', '=A1=A2', '=A1="123"')).toEqual(['TRUE', 'TRUE', 'TRUE', 'FALSE', 'FALSE'])
    // 前後有空白的、全形的
    const { show: loose } = open({ A1: ' 00123 ', A2: '００１２３' })
    expect(loose('=A1="00123"', '=A2="00123"', '=MATCH("00123",A2:A2,0)')).toEqual(['TRUE', 'TRUE', '1'])
    expect(show('=VLOOKUP("00124",A1:B3,2,FALSE)', '=VLOOKUP(124,A1:B3,2,FALSE)', '=XLOOKUP("00124",A1:A3,B1:B3)', '=MATCH(A2,A1:A3,0)', '=SWITCH(A1,"00123","對","錯")')).toEqual(['乙', '乙', '乙', '2', '對'])
  })
})

describe('條碼：超過 15 位的數字', () => {
  const { show, align } = open({ A1: '123456789012345678', A2: '123456789012345679', B1: 5, B2: 7 })

  /** ⚠️ 原本當成數字，電腦只存得下 15、16 位：最後幾位不一樣的兩個條碼算一樣 */
  it('照文字比，一個字都不差', () => {
    expect(show('=A1=A2', '=A1=A1', '=COUNTIF(A1:A2,A1)', '=MATCH(A2,A1:A2,0)', '=VLOOKUP(A2,A1:B2,2,FALSE)', '=EXACT(A1,A2)')).toEqual(['FALSE', 'TRUE', '1', '2', '7', 'FALSE'])
    expect(show('=A1', '=A1&""', '=LEN(A1)', '=RIGHT(A1,3)', '=ISTEXT(A1)')).toEqual(['123456789012345678', '123456789012345678', '18', '678', 'TRUE'])
  })

  it('不加進去；硬要算的話還是算得出來', () => {
    expect(show('=SUM(A1:B2)', '=COUNT(A1:B2)', '=A1/A1', '=A1*0')).toEqual(['12', '2', '1', '0'])
    expect(align('123456789012345678')).toBe('left')
  })

  /** ⚠️ 原本是 120000：帶過來、接成文字都變了 */
  it('12E4 這種批號也是號碼；1E5 是數字', () => {
    const { show: lot, align: side } = open({ A1: '12E4', A2: '120000', A3: '1E5' })
    expect(lot('=A1', '=A1&"-2"', '=A1=A2', '=A1+1', '=A3', '=A3+1')).toEqual(['12E4', '12E4-2', 'FALSE', '120001', '100000', '100001'])
    expect([side('12E4'), side('1E5')]).toEqual(['left', 'right'])
  })
})

describe('條件是數字', () => {
  const { show } = open({ A1: '001-A', A2: '002-B', B1: '=LEFT(A1,3)', B2: '=LEFT(A2,3)', B3: 1 })

  /** 跟 Excel 一樣（LibreOffice 不算） */
  it('等於、不等於的時候，看起來是那個數字的文字也算；比大小的不算', () => {
    expect(show('=COUNTIF(B1:B3,1)', '=COUNTIF(B1:B3,"001")', '=COUNTIF(B1:B3,"<>1")', '=COUNTIF(B1:B3,">0")', '=COUNTIF(A1:A2,1)')).toEqual(['2', '2', '1', '1', '0'])
  })
})

describe('=A1 跟 A1 看起來一樣', () => {
  const { show } = open({ A1: [1234.5, '#,##0.00'], A2: [0.125, '0.0%'], A3: ['5', '0.00'], A4: [7, '@@'], B1: ['=A1*2', '0'] })

  /** ⚠️ 原本只有日期會：A1 是 12.5%，=A1 是 0.125 */
  it('A1 指定的格式也帶過來，挑出來的也是', () => {
    expect(show('=A1', '=A2', '=A3', '=+A1', '=B1', '=IF(A1>0,A2,"")', '=INDEX(A1:A3,1)', '=VLOOKUP(5,A3:A4,1,FALSE)')).toEqual(['1,234.50', '12.5%', '5.00', '1,234.50', '2469', '12.5%', '1,234.50', '5.00'])
  })

  it('算過的不帶；自己有指定的照自己的；看不懂的格式照數字', () => {
    expect(show('=A1*2', '=A1+1', '=-A1', '=SUM(A1:A3)', '=MAX(A1:A3)', '=ROUND(A1,0)', '=A1&"元"')).toEqual(['2469', '1235.5', '-1234.5', '1239.625', '1234.5', '1235', '1234.5元'])
    expect(show(['=A1', '0'], ['=A2', '0%'], '=A4')).toEqual(['1235', '13%', '7'])
    // 打的有指定格式：接成文字還是照打的
    const { show: other } = open({ A1: ['1,234', '0.00'] })
    expect(other('=A1', '=A1&" 片"', ['=A1', '@@'])).toEqual(['1234.00', '1,234 片', '1,234'])
  })
})

describe('日期', () => {
  const { show, align } = open({ A1: '2026/9/1', A2: '2026/10/1', A3: '2026-12-31', B1: 10, B2: 20, B3: 30, C1: '2026/9/28' })

  /** ⚠️ 原本是文字，文字都比數字大：交期過了也不會是逾期 */
  it('跟今天比、互相比照先後', () => {
    expect(show('=IF(A1<TODAY(),"逾期","")', '=IF(A2<TODAY(),"逾期","還沒到")', '=C1=TODAY()', '=A2>A1', '=A3>=A2')).toEqual(['逾期', '還沒到', 'TRUE', 'TRUE', 'TRUE'])
    expect(show('=A1="2026/9/1"', '=A1="2026-09-01"', '=A1<"2026/10/1"', '=A1>DATE(2026,8,31)', '=A1="甲"')).toEqual(['TRUE', 'TRUE', 'TRUE', 'TRUE', 'FALSE'])
    // 算出來的日期跟文字比，跟 Excel 一樣：文字永遠比較大
    expect(show('=TODAY()>"2026/1/1"', '=TODAY()>DATE(2026,1,1)')).toEqual(['FALSE', 'TRUE'])
  })

  it('最早、最晚、平均、幾個；加起來是一個數字', () => {
    expect(show('=MAX(A1:A3)', '=MIN(A1:A3)', '=AVERAGE(A1:A2)', '=MEDIAN(A1:A3)', '=COUNT(A1:A3)', '=LARGE(A1:A3,2)')).toEqual(['2026-12-31', '2026/9/1', '2026/9/16', '2026/10/1', '3', '2026/10/1'])
    expect(show('=SUM(A1:A2)', '=A1*2', '=RANK(A2,A1:A3)')).toEqual(['92562', '92532', '2'])
    // 有些是打的，有些是算的
    const { show: both } = open({ A1: '2026/9/1', A2: '=A1+30', A3: '=A1+10' })
    expect(both('=MIN(A1:A3)', '=MAX(A1:A3)', '=COUNT(A1:A3)')).toEqual(['2026/9/1', '2026/10/1', '3'])
  })

  it('加幾天、下個月、幾個工作天後：照那一天的寫法；差幾天是數字', () => {
    expect(show('=A1+7', '=A3+1', '=7+A1', '=A1-1', '=EDATE(A1,1)', '=EOMONTH(A1,0)', '=WORKDAY(A1,5)', '=EDATE(A3,2)')).toEqual(['2026/9/8', '2027-01-01', '2026/9/8', '2026/8/31', '2026/10/1', '2026/9/30', '2026/9/8', '2027-02-28'])
    expect(show('=EDATE("2026/9/28 22:00",1)', '=EDATE("46,266",1)', '=INT("2026-09-28T08:30")')).toEqual(['2026-10-28', '2026-10-01', '46293'])
    const { show: other } = open({ A1: '2026/9/28 22:00', A2: '46,266', A3: '2026-09-28T08:30' })
    expect(other('=EDATE(A1,1)', '=EDATE(A2,1)', '=INT(A3)', '=EOMONTH(A3,0)')).toEqual(['2026/10/28', '2026-10-01', '2026-09-28', '2026-09-30'])
    expect(show('=100000-A1')).toBe('53734')
    expect(show('=A2-A1', '=DAYS(A2,A1)', '=NETWORKDAYS(A1,A2)', '=DATEDIF(A1,A3,"M")', '=YEAR(A1)', '=WEEKDAY(A1,2)')).toEqual(['30', '30', '23', '3', '2026', '2'])
    expect(show('=TODAY()', '=TODAY()+1', '=TODAY()-A1', '= date(2026,1,1)', '=DATE(2026,12,25)-A1', '=DATEVALUE("2026/3/1")')).toEqual(['2026-09-28', '2026-09-29', '27', '2026-01-01', '115', '2026-03-01'])
  })

  it('條件：晚於、早於、等於那一天', () => {
    expect(show('=COUNTIF(A1:A3,"<2026/10/1")', '=COUNTIF(A1:A3,">="&TODAY())', '=COUNTIF(A1:A3,A2)', '=SUMIF(A1:A3,"<"&TODAY(),B1:B3)', '=COUNTIF(A1:A3,"2026-10-01")')).toEqual(['1', '2', '1', '10', '1'])
    expect(show('=MATCH(DATE(2026,10,1),A1:A3,0)', '=MATCH(TODAY(),A1:A3)', '=VLOOKUP("2026/10/1",A1:B3,2,FALSE)', '=COUNTIF(A1:A3,"2026/1*")')).toEqual(['2', '1', '20', '1'])
    expect(show('=MAXIFS(A1:A3,B1:B3,"<30")', '=SUMIFS(B1:B3,A1:A3,">=2026/9/1",A1:A3,"<=2026/10/31")')).toEqual(['2026/10/1', '30'])
    // 換一種寫法也找得到
    expect(show('=MATCH("2026-09-01",A1:A3,0)', '=VLOOKUP("2026-10-1",A1:B3,2,FALSE)')).toEqual(['1', '20'])
  })

  it('條件是 2000 到 2099 年的數字，當成日期；其他年份的要寫成日期', () => {
    expect(show('=COUNTIF(A1:A3,">36526")', '=COUNTIF(A1:A3,">36525")', '=COUNTIF(A1:A3,"<73050")', '=COUNTIF(A1:A3,"<73051")')).toEqual(['3', '0', '3', '0'])
    const { show: old } = open({ A1: '1985/3/1', A2: '1999/12/31', A3: '2101/5/1' })
    expect(old('=COUNTIF(A1:A3,A1)', '=COUNTIF(A1:A3,"1985-3-1")', '=COUNTIF(A1:A3,"<2000/1/1")', '=COUNTIF(A1:A3,">"&A2)')).toEqual(['1', '1', '2', '1'])
  })

  it('接成文字照打的；TEXT 照給的格式', () => {
    expect(show('=A1&"～"&A2', '="交期 "&A1', '=LEFT(A1,4)', '=LEN(A1)', '=TEXT(A1,"mm/dd")', '=TODAY()&""', '=TEXT(TODAY(),"yyyy/m/d")')).toEqual(['2026/9/1～2026/10/1', '交期 2026/9/1', '2026', '8', '09/01', '46293', '2026/9/28'])
  })

  it('直接帶過來、挑出來的照那一格的樣子', () => {
    expect(show('=A1', '=IF(B1>0,A3,"")', '=INDEX(A1:A3,2)', '=IFERROR(A1+7,"")', '=CHOOSE(2,A1,A2)', '=IF(A1="","",A1+7)')).toEqual(['2026/9/1', '2026-12-31', '2026/10/1', '2026/9/8', '2026/10/1', '2026/9/8'])
  })

  it('只有日期函式包在外面才是日期；YEAR、月份、天數是數字，接了字的是文字', () => {
    expect(show('=YEAR(TODAY())', '=MONTH(A1)', '=DATE(2026,1,1)&")"', '=INT(A1)', '=B9+1')).toEqual(['2026', '9', '46023)', '2026/9/1', '1'])
    expect(['=A1', '=A1+7', '2026/9/1', '2026/2/30'].map(align)).toEqual(['right', 'right', 'right', 'left'])
  })

  it('套了日期格式的數字也是日期；日期套了數字格式就是數字', () => {
    const { show: other } = open({ A1: [46054, 'yyyy-mm-dd'], A2: ['2026/2/1', '0'], A3: ['46055', 'yyyy/m/d'] })
    expect(other('=A1', '=A1+1', '=A3+1', '=A2', '=A2+1', '=A1=A2', '=MAX(A1,A3)', ['=A1+1', '0'])).toEqual(['2026-02-01', '2026-02-02', '2026/2/3', '46054', '46055', 'TRUE', '2026/2/2', '46055'])
  })
})

describe('手打的日期跟數字在同一欄', () => {
  const { show } = open({ A1: '2026/2/1', A2: 120, A3: 80, B1: '=DATE(2026,2,1)', B2: 5 })

  it('加總、最大、平均、幾個，要的是下面的數字：標題列的日期不算', () => {
    expect(show('=SUM(A1:A3)', '=MAX(A1:A3)', '=AVERAGE(A1:A3)', '=COUNT(A1:A3)', '=LARGE(A1:A3,1)', '=COUNTA(A1:A3)')).toEqual(['200', '120', '100', '2', '120', '3'])
    expect(show('=COUNTIF(A1:A3,">100")', '=SUMIF(A1:A3,">0")', '=COUNTIF(A1:A3,"<>120")', '=COUNTIF(A1:A3,">2026/1/1")', '=SUMIF(A1:A3,"<>",A1:A3)')).toEqual(['1', '200', '2', '1', '200'])
  })

  it('直接指著的、公式算出來的日期照算（跟 Excel 一樣）', () => {
    expect(show('=SUM(A1,A2)', '=SUM(B1:B2)', '=MAX(B1:B2)')).toEqual(['46174', '46059', '46054'])
  })
})

describe('時間、工時', () => {
  const { show, align } = open({ A1: '8:30', A2: '17:45', A3: '9:00:30', B1: '22:00', B2: '6:00', C1: '2026/9/28 22:00', C2: '2026/9/29 6:00' })

  it('下班減上班是幾小時幾分；加起來超過一天的一直加上去', () => {
    expect(show('=A2-A1', '=A1+A2', '=SUM(A1:A2)', '=SUM(A1:A3)', '=A1-A2', '=C2-C1')).toEqual(['9:15', '26:15', '26:15', '35:15:30', '-9:15', '8:00'])
    // 有一邊有秒的就有秒；差幾小時不管先後
    expect(show('=A2-A3', '=A3-A1', '=ABS(A1-A2)')).toEqual(['8:44:30', '0:30:30', '9:15'])
    // 沒有意義的是一個數字：兩個日期相加、時間減日期
    expect(show('=C1+C2', '=A1-C1', '=A1-C1+50000')).toEqual(['92588.1666666667', '-46293.5625', '3706.4375'])
    // 跨過半夜的班
    expect(show('=MOD(B2-B1,1)', '=IF(B2<B1,B2+1,B2)-B1')).toEqual(['8:00', '8:00'])
  })

  it('換成幾小時是數字', () => {
    expect(show('=(A2-A1)*24', '=A1*24', '=HOUR(A2)', '=MINUTE(A2)', '=ROUND((A2-A1)*24,1)')).toEqual(['9.25', '8.5', '17', '45', '9.3'])
  })

  it('平均、最早、進位到 15 分鐘還是時間；比早晚', () => {
    expect(show('=AVERAGE(A1:A2)', '=MIN(A1:A2)', '=CEILING(A1+1/1440,15/1440)', '=FLOOR(A2,1/24)', '=A1+1/24', '=A1<"12:00"', '=A1<TIME(9,0,0)', '=COUNTIF(A1:A2,">12:00")')).toEqual([
      '13:07', '8:30', '8:45', '17:00', '9:30', 'TRUE', 'TRUE', '1',
    ])
    expect(show('=ROUND(A1,2)', '=ROUND(A1,0)', '=CEILING(A1,1)')).toEqual(['8:24', '0', '1'])
    // 算到整天的是幾天
    expect(show('=ROUND(A2-A1,0)', '=ROUNDUP(SUM(A1:A2),0)', '=ROUND(A2-A1,2)')).toEqual(['0', '2', '9:21'])
  })

  it('日期加時間、拿掉時間、拿掉日期', () => {
    expect(show('=C1+B2', '=C1+"8:00"', '=INT(C1)', '=MOD(C1,1)', '=INT(NOW())', '=NOW()', '=TODAY()+A1')).toEqual(['2026/9/29 04:00', '2026/9/29 06:00', '2026/9/28', '22:00', '2026-09-28', '2026-09-28 18:00', '2026-09-28 08:30'])
    expect(show('=TIME(8,0,0)', '=TIMEVALUE("6:30")', '=TIMEVALUE("2026/9/1 6:30")', '=TIMEVALUE("2026/9/1 6:30")*24')).toEqual(['08:00', '06:30', '06:30', '6.5'])
    expect(show('=TODAY()+A3', '=ROUND(C1,0)', '=ROUNDDOWN(C1,0)', '=ROUNDUP(C1,0)', '=FLOOR(C1,1)')).toEqual(['2026-09-28 09:00:30', '2026/9/29', '2026/9/28', '2026/9/29', '2026/9/28'])
    const { show: other } = open({ A1: '2026/9/28 22:00:15', A2: '2026/9/28', A3: '40:00' })
    expect(other('=MOD(A1,1)', '=MOD(A2,1)', '=INT(A3)', '=MOD(A3,1)')).toEqual(['22:00:15', '0', '1', '16:00'])
    // 一週的第幾天這種是數字
    expect(Number(other('=MOD(A1,7)'))).toBeCloseTo(2.91684, 5)
  })

  it('接成文字照打的，靠右', () => {
    expect(show('=A1&"～"&A2')).toBe('8:30～17:45')
    expect([align('8:30'), align('=A2-A1')]).toEqual(['right', 'right'])
  })
})
