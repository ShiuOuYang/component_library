import { describe, expect, it } from 'vitest'
import { cycleAbsolute, isFormula, refOf, refsIn, takesRef, tidyFormula } from '@/components/library/excel/formula/draft'

/** 打到一半的公式：哪裡放得下位址、用到哪些格子、F4、收下時補正 */

/** 用 | 標游標、用 [ ] 標選起來的那一段 */
const at = (marked: string): [string, number, number] => {
  const start = marked.search(/[|[]/)
  const text = marked.replace(/[|[\]]/g, '')
  return [text, start, marked.includes('[') ? marked.indexOf(']') - 1 : start]
}

describe('放得下位址的地方', () => {
  it.each(['=|', '=SUM(|', '=SUM(|)', '=SUM(A1,|', '=A1+|', '=A1 + |', '=A1-|', '=A1*|', '=A1/|', '=A1^|', '=A1&|', '=A1>|', '=A1<=|', '=A1<>|', '=-|', '=A1:|', '=(A1+|)*2', '="a"&|', '=A1%+|', '=IF(A1>1,|,2)'])('%s', (marked) => {
    expect(takesRef(...at(marked))).toBe(true)
  })

  it.each(['|', '10|', 'a+|', '=A1|', '=SU|', '=SUM(A1:B2|', '=SUM()|', '=A1%|', '=|A1', '=A1+|B1', '=A1+| 5', '="a|"', '="a+|', "='一月|", "='一月'!|", '=一月!|', '=SUM|('])('%s 放不下', (marked) => {
    expect(takesRef(...at(marked))).toBe(false)
  })

  it('選起來的那一段換掉之後放得下就可以', () => {
    expect(takesRef(...at('=SUM([A1:A3])'))).toBe(true)
    expect(takesRef(...at('=[A1]+B1'))).toBe(true)
    // 只選到一半
    expect(takesRef(...at('=SUM(A[1:A3])'))).toBe(false)
    expect(takesRef(...at('=SUM([A1:A]3)'))).toBe(false)
  })

  it('全形的也算；字串、工作表名稱裡的逗號、括號不算', () => {
    for (const marked of ['＝|', '=SUM（|', '=SUM(A1，|', '＝Ａ１＋|', '=A1：|']) expect([marked, takesRef(...at(marked))]).toEqual([marked, true])
    for (const marked of ['="甲，|', '=“甲，|', "='一月（|"]) expect([marked, takesRef(...at(marked))]).toEqual([marked, false])
    expect([isFormula('=1'), isFormula('＝1'), isFormula(' =1'), isFormula(''), isFormula('-1')]).toEqual([true, true, false, false, false])
  })
})

describe('用到哪些格子', () => {
  /** 「第幾個 工作表! 左上:右下」 */
  const used = (text: string) => refsIn(text).map(({ sheet, range: { rs, re, cs, ce }, nth }) => `${nth} ${sheet === null ? '' : `${sheet}!`}${cs},${rs}:${ce},${re}`)

  it('照出現的順序；同一塊用好幾次的算同一個；反著寫的也是同一塊', () => {
    expect(used('=A1+B2:C4*$A$1-C4:B2')).toEqual(['0 1,1:1,1', '1 2,2:3,4'])
    expect(used('=a1+A1:A1')).toEqual(['0 1,1:1,1'])
    expect(used('=C4:B2')).toEqual(['0 2,2:3,4'])
  })

  it('整欄、整列到底', () => {
    expect(used('=SUM(B:C,4:3)')).toEqual(['0 2,1:3,Infinity', '1 1,3:Infinity,4'])
  })

  it('別張工作表的分開算，名稱不分大小寫', () => {
    expect(used("=A1+Data!A1+data!A1+'一 月'!B2")).toEqual(['0 1,1:1,1', '1 Data!1,1:1,1', '2 一 月!2,2:2,2'])
  })

  it('打到一半的、全形的也讀得出來；函式名稱、字串不是', () => {
    expect(used('=SUM(A1:B2,C')).toEqual(['0 1,1:2,2'])
    expect(used('=ＳＵＭ（Ａ１：Ｂ２，')).toEqual(['0 1,1:2,2'])
    expect(used('=LOG10(5)&"A1"')).toEqual([])
    expect([used('A1+B1'), used('')]).toEqual([[], []])
  })
})

describe('整段文字是一個位址', () => {
  const ref = (text: string) => {
    const { sheet, range } = refOf(text) ?? {}
    return range ? `${sheet === null ? '' : `${sheet}!`}${range.cs},${range.rs}:${range.ce},${range.re}` : null
  }

  it('一格、一塊、整欄、整列、別張工作表；大小寫、錢號、前後空白、全形都可以', () => {
    expect(['B200', 'b200', ' $B$200 ', 'Ｂ２００', 'A1:C20', 'C20：A1', 'B:B', '5:2'].map(ref)).toEqual(['2,200:2,200', '2,200:2,200', '2,200:2,200', '2,200:2,200', '1,1:3,20', '1,1:3,20', '2,1:2,Infinity', '1,2:Infinity,5'])
    expect(["Data!A1", "'Q1 Data'!A1:B2", '一月！C3'].map(ref)).toEqual(['Data!1,1:1,1', 'Q1 Data!1,1:2,2', '一月!3,3:3,3'])
  })

  it('前後還有別的字、不只一個、不是位址的都不算', () => {
    expect(['', ' ', '甲', 'B', '12', '0', 'A0', '=A1', 'A1+B1', 'A1,B2', 'A1 B2', 'A1:', 'SUM(A1)', '"A1"', 'Data!', '!A1', 'LOT-A1'].map(ref)).toEqual(Array(17).fill(null))
  })
})

describe('F4', () => {
  const f4 = (marked: string) => {
    const next = cycleAbsolute(...at(marked))
    if (!next) return null
    const { text, start, end } = next
    return start === end ? `${text.slice(0, start)}|${text.slice(start)}` : `${text.slice(0, start)}[${text.slice(start, end)}]${text.slice(end)}`
  }

  it('A1 → $A$1 → A$1 → $A1 → A1，游標碰到就算', () => {
    expect(['=A1|', '=$A$1|', '=A$1|', '=$A1|'].map(f4)).toEqual(['=$A$1|', '=A$1|', '=$A1|', '=A1|'])
    expect(['=|A1+B1', '=A|1+B1', '=A1|+B1', '=A1+|B1'].map(f4)).toEqual(['=$A$1|+B1', '=$A$1|+B1', '=$A$1|+B1', '=A1+$B$1|'])
  })

  it('範圍只換游標碰到的那一端；整段選起來的兩端一起換，換完還選著', () => {
    expect(['=SUM(A1|:B2)', '=SUM(A1:|B2)', '=SUM(A1:B2|)'].map(f4)).toEqual(['=SUM($A$1|:B2)', '=SUM(A1:$B$2|)', '=SUM(A1:$B$2|)'])
    expect(f4('=SUM([A1:B2])')).toBe('=SUM([$A$1:$B$2])')
    // 兩端原本不一樣：照前面那一端
    expect(f4('=[$A$1:B2]')).toBe('=[A$1:B$2]')
  })

  it('整欄、整列只有一種 $；別張工作表的只換位址', () => {
    expect(['=A:C|', '=$A:$C|', '=3:5|', '=$3:$5|'].map(f4)).toEqual(['=$A:$C|', '=A:C|', '=$3:$5|', '=3:5|'])
    expect(f4("='一 月'!B2|")).toBe("='一 月'!$B$2|")
  })

  it('沒有碰到位址的不動；函式名稱、字串不是位址', () => {
    expect(['=A1+5|', '=SUM(|', '=LOG10|(5)', '="A1|"', '|=A1'].map(f4)).toEqual([null, null, null, null, null])
  })
})

describe('收下時補正', () => {
  it('少打的右括號補上；字串裡的括號不算', () => {
    expect(tidyFormula('=SUM(A1:A3')).toBe('=SUM(A1:A3)')
    expect(tidyFormula('=ROUND(SUM(A1:A3')).toBe('=ROUND(SUM(A1:A3))')
    expect(tidyFormula('=IF(A1>1,"(",2')).toBe('=IF(A1>1,"(",2)')
  })

  it('全形的換成半形，字串、工作表名稱照打的', () => {
    expect(tidyFormula('＝ＳＵＭ（Ａ１：Ａ３，５）＊２')).toBe('=SUM(A1:A3,5)*2')
    expect(tidyFormula('=IF(A1=“良品，A”，1，2）')).toBe('=IF(A1="良品，A",1,2)')
    expect(tidyFormula('=＂（＂&A1')).toBe('="（"&A1')
    expect(tidyFormula("='一月（下）'!A1，")).toBe("='一月（下）'!A1，")
    expect(tidyFormula("=SUM('一月（下）'!A1，B2")).toBe("=SUM('一月（下）'!A1,B2)")
  })

  it('本來就看得懂的不動；補了還是看不懂的照打的留著；不是公式的不碰', () => {
    for (const text of ['=SUM(A1:A3)', '="（，）"', "='一月（下）'!A1", '=1+*2', '=', '=SUM(A1))', '=A1 B1', '（備註，', '12，000', '']) expect(tidyFormula(text)).toBe(text)
  })
})
