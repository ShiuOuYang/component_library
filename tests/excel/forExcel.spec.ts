import { describe, expect, it } from 'vitest'
import { excelNames, excelValues } from '@/components/library/excel/formula/forExcel'

/** 公式寫進 .xlsx 檔案的樣子 */

const named = (formula: string, { sheets = ['Data'], long = [] as string[] } = {}) =>
  excelNames(formula, { hasSheet: (name) => sheets.includes(name), isLong: (part) => long.includes(part) })

describe('excelNames：函式、工作表的名稱', () => {
  /** ⚠️ 原本照打的寫進檔案：LibreOffice 重算後是 #NAME? */
  it('2010 年以後的函式前面要加 _xlfn.', () => {
    expect(named('IFS(A1>1,"高",TRUE,"低")')).toBe('_xlfn.IFS(A1>1,"高",TRUE,"低")')
    expect(named('XLOOKUP(A1,B:B,C:C)')).toBe('_xlfn.XLOOKUP(A1,B:B,C:C)')
    expect(named('STDEV.S(A1:A3)/STDEV(A1:A3)')).toBe('_xlfn.STDEV.S(A1:A3)/STDEV(A1:A3)')
    expect(named('SUM(IFNA(A1,0),MAXIFS(A:A,B:B,1))')).toBe('SUM(_xlfn.IFNA(A1,0),_xlfn.MAXIFS(A:A,B:B,1))')
    expect(named('FILTER(A1:A9,B1:B9>1)')).toBe('_xlfn._xlws.FILTER(A1:A9,B1:B9>1)')
  })

  it('AVG 是這個編輯器的別名，Excel 只有 AVERAGE；字串裡的不動', () => {
    expect(named('AVG(A1:A3)+avg(B1)&"AVG("')).toBe('AVERAGE(A1:A3)+AVERAGE(B1)&"AVG("')
  })

  it('小寫的函式名稱換成大寫，其他的（空白、$、小寫的位址）照打的', () => {
    expect(named('sum( $A$1 , b2:B3 ) * 2 + ifs(a1>1,1)')).toBe('SUM( $A$1 , b2:B3 ) * 2 + _xlfn.IFS(a1>1,1)')
  })

  /** 這裡可以省略的引數，Excel 不行 */
  it('補上 Excel 一定要有的第二個引數', () => {
    expect(named('CEILING(A1)+FLOOR(A1)')).toBe('CEILING(A1,1)+FLOOR(A1,1)')
    expect(named('ROUND(A1/B1)+ROUNDUP(A1)+ROUNDDOWN(A1)')).toBe('ROUND(A1/B1,0)+ROUNDUP(A1,0)+ROUNDDOWN(A1,0)')
    expect(named('IF(A1>1)')).toBe('IF(A1>1,FALSE)')
    // 有給的不動
    expect(named('ROUND(A1,2)+CEILING(A1,5)')).toBe('ROUND(A1,2)+CEILING(A1,5)')
    // 裡面、外面都要補
    expect(named('ROUND(CEILING(A1))')).toBe('ROUND(CEILING(A1,1),0)')
  })

  it('工作表名稱需要引號的加上去；沒有的工作表是 #REF!', () => {
    expect(named('Data!A1+沒有!B2')).toBe('Data!A1+#REF!')
    expect(named("'Q1'!A1", { sheets: ['Q1'] })).toBe("'Q1'!A1")
    expect(named('Q1!A1+SUM(Q1!A1:A3)', { sheets: ['Q1'] })).toBe("'Q1'!A1+SUM('Q1'!A1:A3)")
  })
})

describe('excelNames：18 位的條碼當條件', () => {
  const options = { long: ['G2', 'LEFT(G2,18)'] }

  /** Excel 的條件把一長串數字當成數字，只比前 15 位：兩個不同的條碼會算成一樣 */
  it('後面接 "*" 才照文字比', () => {
    expect(named('COUNTIF(G:G,G2)', options)).toBe('COUNTIF(G:G,G2&"*")')
    expect(named('COUNTIF(G:G,"123456789012345678")')).toBe('COUNTIF(G:G,"123456789012345678*")')
    expect(named('SUMIF(G:G,LEFT(G2,18),C:C)', options)).toBe('SUMIF(G:G,LEFT(G2,18)&"*",C:C)')
  })

  it('只換條件那幾個引數，一般的不動', () => {
    expect(named('COUNTIFS(G:G,G2,A:A,A2,G:G,G2)', options)).toBe('COUNTIFS(G:G,G2&"*",A:A,A2,G:G,G2&"*")')
    expect(named('SUMIFS(G2,G:G,G2)', options)).toBe('SUMIFS(G2,G:G,G2&"*")')
    expect(named('AVERAGEIFS(C:C,G:G,G2)+AVERAGEIF(G:G,G2,C:C)', options)).toBe('AVERAGEIFS(C:C,G:G,G2&"*")+AVERAGEIF(G:G,G2&"*",C:C)')
    expect(named('MAXIFS(C:C,G:G,G2)-MINIFS(C:C,G:G,G2)', options)).toBe('_xlfn.MAXIFS(C:C,G:G,G2&"*")-_xlfn.MINIFS(C:C,G:G,G2&"*")')
    expect(named('MATCH(G2,G:G,0)&G2&COUNTIF(A:A,A2)&COUNTIF(A:A,"1234")', options)).toBe('MATCH(G2,G:G,0)&G2&COUNTIF(A:A,A2)&COUNTIF(A:A,"1234")')
  })
})

/** A1 是 2026/2/1、B1 是 1,234、C1 是文字、VLOOKUP(…) 找到日期 */
const LOOKS: Record<string, string> = { A1: 'yyyy/m/d', $A$1: 'yyyy/m/d', B1: '#,##0', D1: '"NT$"#,##0', 'VLOOKUP(C1,A:B,2,FALSE)': 'yyyy/m/d', 'MAX(A1:A9)': 'yyyy/m/d', 'Data!A1': 'yyyy/m/d', 'Data!A2': '#,##0' }
const valued = (formula: string) => excelValues(formula, (part) => LOOKS[part] ?? '')

describe('excelValues：接成文字的照看到的', () => {
  it('& 兩邊、文字函式的引數', () => {
    expect(valued('A1&"～"&C1')).toBe('TEXT(A1,"yyyy/m/d")&"～"&C1')
    expect(valued('"共 " & B1 & " 件"')).toBe('"共 " & TEXT(B1,"#,##0") & " 件"')
    expect(valued('LEFT(A1,4)&LEN(B1)&MID($A$1,6,1)')).toBe('LEFT(TEXT(A1,"yyyy/m/d"),4)&LEN(TEXT(B1,"#,##0"))&MID(TEXT($A$1,"yyyy/m/d"),6,1)')
    expect(valued('SUBSTITUTE(A1,"/","-")')).toBe('SUBSTITUTE(TEXT(A1,"yyyy/m/d"),"/","-")')
    expect(valued('CONCATENATE(A1,B1)')).toBe('CONCATENATE(TEXT(A1,"yyyy/m/d"),TEXT(B1,"#,##0"))')
    expect(valued('REPT(C1,B1)')).toBe('REPT(C1,B1)')
  })

  it('格式裡的引號寫兩次', () => {
    expect(valued('D1&"元"')).toBe('TEXT(D1,"""NT$""#,##0")&"元"')
  })

  it('拿去算的不動', () => {
    expect(valued('A1+7')).toBe('A1+7')
    expect(valued('SUM(B1,A1)*2')).toBe('SUM(B1,A1)*2')
    expect(valued('YEAR(A1)&"年"')).toBe('YEAR(A1)&"年"')
    expect(valued('(A1+7)&"起"')).toBe('(A1+7)&"起"')
    expect(valued('-B1&"%"')).toBe('-B1&"%"')
  })

  it('函式的結果是日期的，整個包起來', () => {
    expect(valued('VLOOKUP(C1,A:B,2,FALSE)&"到貨"')).toBe('TEXT(VLOOKUP(C1,A:B,2,FALSE),"yyyy/m/d")&"到貨"')
    expect(valued('"最晚 "&MAX(A1:A9)')).toBe('"最晚 "&TEXT(MAX(A1:A9),"yyyy/m/d")')
  })

  it('原封不動傳回去的（IF、IFERROR、CHOOSE）換裡面的', () => {
    expect(valued('IF(A1="","",A1)&"～"')).toBe('IF(A1="","",TEXT(A1,"yyyy/m/d"))&"～"')
    expect(valued('IFERROR(A1,"沒有")&"x"')).toBe('IFERROR(TEXT(A1,"yyyy/m/d"),"沒有")&"x"')
    expect(valued('IFNA(B1,A1)&"x"')).toBe('IFNA(TEXT(B1,"#,##0"),TEXT(A1,"yyyy/m/d"))&"x"')
    expect(valued('CHOOSE(B1,A1,C1)&"x"')).toBe('CHOOSE(B1,TEXT(A1,"yyyy/m/d"),C1)&"x"')
    expect(valued('IFS(B1>1,A1,TRUE,B1)&"x"')).toBe('IFS(B1>1,TEXT(A1,"yyyy/m/d"),TRUE,TEXT(B1,"#,##0"))&"x"')
    expect(valued('SWITCH(C1,"甲",A1,"乙",B1,A1)&"x"')).toBe('SWITCH(C1,"甲",TEXT(A1,"yyyy/m/d"),"乙",TEXT(B1,"#,##0"),TEXT(A1,"yyyy/m/d"))&"x"')
    // 條件那幾個不是
    expect(valued('IF(A1,B1,"")&"x"')).toBe('IF(A1,TEXT(B1,"#,##0"),"")&"x"')
    expect(valued('IFS(A1,B1)&"x"')).toBe('IFS(A1,TEXT(B1,"#,##0"))&"x"')
    // 換了裡面的，外面不用再包一次
    expect(excelValues('IF(C1,A1,"")&"x"', () => '0.0')).toBe('IF(C1,TEXT(A1,"0.0"),"")&"x"')
    // 沒有接成文字的不動
    expect(valued('IF(C1="",A1,B1)')).toBe('IF(C1="",A1,B1)')
  })

  it('把一塊接起來的一格一格寫，每一格各有各的格式', () => {
    expect(valued('TEXTJOIN("、",TRUE,A1:C1)')).toBe('TEXTJOIN("、",TRUE,TEXT(A1,"yyyy/m/d"),TEXT(B1,"#,##0"),C1)')
    expect(valued('CONCAT(Data!$A$1:$A$3)')).toBe('CONCAT(TEXT(Data!A1,"yyyy/m/d"),TEXT(Data!A2,"#,##0"),Data!A3)')
    // 都是文字的照原本的；太多格的（一個函式最多 255 個引數）也是
    expect(valued('CONCAT(E1:E3)&TEXTJOIN(",",TRUE,A1:A300)')).toBe('CONCAT(E1:E3)&TEXTJOIN(",",TRUE,A1:A300)')
  })
})

describe('excelValues：跟文字比的寫成日期、數字', () => {
  /** Excel 的文字永遠比數字大：=A1<"2026/3/1" 一直是 TRUE */
  it('公式裡的日期、時間、金額', () => {
    expect(valued('A1<"2026/3/1"')).toBe('A1<DATE(2026,3,1)')
    expect(valued('"2026-03-01"<=A1')).toBe('DATE(2026,3,1)<=A1')
    expect(valued('A1>"2026/3/1 8:30"')).toBe('A1>DATE(2026,3,1)+TIME(8,30,0)')
    expect(valued('E1>="17:30:05"')).toBe('E1>=TIME(17,30,5)')
    expect(valued('E1>"40:30"')).toBe('E1>1.6875')
    expect(valued('B1="1,234"')).toBe('B1=1234')
    expect(valued('IF(A1>"2026/3/1","晚","早")')).toBe('IF(A1>DATE(2026,3,1),"晚","早")')
  })

  it('跟文字、編號比是不是一樣的，另一邊照文字', () => {
    expect(valued('A1="05"')).toBe('TEXT(A1,"yyyy/m/d")="05"')
    expect(valued('LEFT(C1,2)<>B1')).toBe('LEFT(C1,2)<>TEXT(B1,"#,##0")')
    expect(valued('A1=C1&"/1"')).toBe('TEXT(A1,"yyyy/m/d")=C1&"/1"')
    // 比大小、跟一格比的不動
    expect(valued('A1<LEFT(C1,2)')).toBe('A1<LEFT(C1,2)')
    expect(valued('A1>C1')).toBe('A1>C1')
    expect(valued('A1=C1')).toBe('A1=C1')
    expect(valued('A1>5')).toBe('A1>5')
  })

  it('拿去找的：MATCH、VLOOKUP、XLOOKUP、SWITCH', () => {
    expect(valued('MATCH("2026/3/15",A:A,0)')).toBe('MATCH(DATE(2026,3,15),A:A,0)')
    expect(valued('VLOOKUP("1,234",A:C,2,FALSE)')).toBe('VLOOKUP(1234,A:C,2,FALSE)')
    expect(valued('XLOOKUP("甲",A:A,B:B,"2026/3/1")')).toBe('XLOOKUP("甲",A:A,B:B,"2026/3/1")')
    expect(valued('SWITCH(A1,"2026/2/1","一","2026/3/1","二","2026/4/1")')).toBe('SWITCH(A1,DATE(2026,2,1),"一",DATE(2026,3,1),"二","2026/4/1")')
    expect(valued('SWITCH(A1,B1,"一","二")&"x"')).toBe('SWITCH(A1,B1,"一","二")&"x"')
    expect(valued('SWITCH(LEFT(C1,2),A1,"一","二")')).toBe('SWITCH(LEFT(C1,2),TEXT(A1,"yyyy/m/d"),"一","二")')
    // 條件本來就認得日期，不用換
    expect(valued('COUNTIF(A:A,"2026/2/1")')).toBe('COUNTIF(A:A,"2026/2/1")')
  })
})
