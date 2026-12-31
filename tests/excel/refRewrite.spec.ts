import { describe, expect, it } from 'vitest'
import { hasCell, parseRef, type CellRange } from '@/components/library/excel/formula/cellRef'
import {
  adjustFormulaForChange,
  adjustIndex,
  adjustRange,
  mapRefs,
  moveInFormula,
  shiftFormula,
} from '@/components/library/excel/formula/refRewrite'

/**
 * 每一個 expect 的期望值都是「在真的 Excel 裡做同樣操作會得到的公式」。
 */

describe('mapRefs：只認參照，不誤傷其他東西', () => {
  const collect = (f: string) => {
    const found: string[] = []
    mapRefs(f, (ref) => {
      found.push(`${ref.start.c},${ref.start.r}${ref.end ? `:${ref.end.c},${ref.end.r}` : ''}`)
      return null
    })
    return found
  }

  it('找得到單格、範圍、絕對與混合參照', () => {
    expect(collect('A1+$B$2+C$3+$D4+SUM(E1:F2)')).toEqual(['1,1', '2,2', '3,3', '4,4', '5,1:6,2'])
  })

  it('字串常值裡的 A1 不是參照', () => {
    expect(collect('"A1 是字"&B2')).toEqual(['2,2'])
    expect(collect('"含 ""A1"" 的字串"&C3')).toEqual(['3,3'])
  })

  it('LOG10( / ATAN2( 是函式名，不是參照', () => {
    expect(collect('LOG10(A1)+ATAN2(B1,C1)')).toEqual(['1,1', '2,1', '3,1'])
  })

  it('1E5 這種科學記號不會被當成 E5', () => {
    expect(collect('1E5+A1')).toEqual(['1,1'])
  })

  it('沒有改寫時原樣保留（大小寫、空白都不動）', () => {
    const f = 'sum( a1 : b2 ) + "x"'
    expect(mapRefs(f, () => null)).toBe(f)
  })

  it('整欄沒有列，整列沒有欄；字串裡的不算', () => {
    expect(collect('SUM(A:$C)+SUM($2:3)')).toEqual(['1,null:3,null', 'null,2:null,3'])
    expect(collect('"1:3"&"A:A"')).toEqual([])
  })

  it('說得出在第幾個字、幾個字長，不含工作表名稱', () => {
    const f = "=B2+'一 月'!$C$3:D4*Data!A:A"
    const parts: string[] = []
    mapRefs(f, (_, at, length) => {
      parts.push(f.slice(at, at + length))
      return null
    })
    expect(parts).toEqual(['B2', '$C$3:D4', 'A:A'])
  })
})

describe('整欄、整列', () => {
  const insertCol = { axis: 'col', at: 2, count: 1 } as const
  const deleteCol = { axis: 'col', at: 2, count: -1 } as const

  it('複製、填滿：往右換下一欄、往下換下一列，固定的不動', () => {
    expect(shiftFormula('=SUM(A:B)', 5, 1)).toBe('=SUM(B:C)')
    expect(shiftFormula('=SUM(1:2)', 1, 5)).toBe('=SUM(2:3)')
    expect(shiftFormula('=SUM($A:$B,$1:$2)', 3, 3)).toBe('=SUM($A:$B,$1:$2)')
    expect(shiftFormula('=SUM(A:A)', 0, -1)).toBe('=SUM(#REF!)')
  })

  it('插入、刪除欄跟著動，插入、刪除列不影響', () => {
    expect(adjustFormulaForChange('=SUM(B:C)', insertCol)).toBe('=SUM(C:D)')
    expect(adjustFormulaForChange('=SUM(A:C)', insertCol)).toBe('=SUM(A:D)')
    expect(adjustFormulaForChange('=SUM(A:C)', deleteCol)).toBe('=SUM(A:B)')
    expect(adjustFormulaForChange('=SUM(B:B)', deleteCol)).toBe('=SUM(#REF!)')
    expect(adjustFormulaForChange('=SUM(B:C)', { axis: 'row', at: 1, count: 2 })).toBe('=SUM(B:C)')
    expect(adjustFormulaForChange('=SUM(2:3)', { axis: 'row', at: 1, count: 2 })).toBe('=SUM(4:5)')
    expect(adjustFormulaForChange('=SUM(2:3)', insertCol)).toBe('=SUM(2:3)')
  })
})

describe('shiftFormula：複製貼上 / 填充', () => {
  it('相對參照跟著位移', () => {
    expect(shiftFormula('A1*2', 1, 0)).toBe('A2*2')
    expect(shiftFormula('A1+B1', 0, 1)).toBe('B1+C1')
  })

  it('$A$1 完全不動', () => {
    expect(shiftFormula('$A$1*B1', 3, 2)).toBe('$A$1*D4')
  })

  it('混合參照只固定有 $ 的那一邊', () => {
    expect(shiftFormula('$A1', 2, 2)).toBe('$A3')
    expect(shiftFormula('A$1', 2, 2)).toBe('C$1')
  })

  it('範圍的兩端都位移', () => {
    expect(shiftFormula('SUM(A1:A3)', 0, 1)).toBe('SUM(B1:B3)')
    expect(shiftFormula('SUM($A$1:A3)', 1, 0)).toBe('SUM($A$1:A4)')
  })

  it('移出工作表邊界變成 #REF!', () => {
    expect(shiftFormula('A1', -1, 0)).toBe('#REF!')
    expect(shiftFormula('A1+B2', 0, -1)).toBe('#REF!+A2')
    // 最後一列、最後一欄
    expect(shiftFormula('A1048575+A1048576', 1, 0)).toBe('A1048576+#REF!')
    expect(shiftFormula('XFC1+XFD1+SUM(XFD:XFD)', 0, 1)).toBe('XFD1+#REF!+SUM(#REF!)')
  })

  it('位移量為 0 時原樣回傳', () => {
    expect(shiftFormula('a1+B2', 0, 0)).toBe('a1+B2')
  })
})

describe('adjustIndex', () => {
  it('插入：插入點（含）之後往後推', () => {
    expect(adjustIndex(2, { axis: 'row', at: 3, count: 2 })).toBe(2)
    expect(adjustIndex(3, { axis: 'row', at: 3, count: 2 })).toBe(5)
  })

  it('刪除：被刪的回 null，之後的往前拉', () => {
    const del = { axis: 'row' as const, at: 3, count: -2 }
    expect(adjustIndex(2, del)).toBe(2)
    expect(adjustIndex(3, del)).toBeNull()
    expect(adjustIndex(4, del)).toBeNull()
    expect(adjustIndex(5, del)).toBe(3)
  })
})

describe('adjustFormulaForChange：插入列欄', () => {
  /**
   * ⚠️ 這就是在真實瀏覽器重現的那個 bug：
   *    A3 放 =A1+A2（顯示 30），在第 1 列上方插入一列，
   *    公式搬到 A4 卻還是 =A1+A2，結果默默變成 10。
   */
  it('在參照上方插入列，參照跟著往下', () => {
    expect(adjustFormulaForChange('A1+A2', { axis: 'row', at: 1, count: 1 })).toBe('A2+A3')
  })

  it('插入點之前的參照不動', () => {
    expect(adjustFormulaForChange('A1+A5', { axis: 'row', at: 3, count: 1 })).toBe('A1+A6')
  })

  it('絕對參照也要跟著動（它指的是「那一格」）', () => {
    expect(adjustFormulaForChange('$A$5', { axis: 'row', at: 2, count: 1 })).toBe('$A$6')
  })

  it('插入在範圍中間，範圍撐大', () => {
    expect(adjustFormulaForChange('SUM(A1:A10)', { axis: 'row', at: 5, count: 1 })).toBe('SUM(A1:A11)')
  })

  it('插入欄只影響欄座標', () => {
    expect(adjustFormulaForChange('A1+C1+C5', { axis: 'col', at: 2, count: 1 })).toBe('A1+D1+D5')
  })

  it('別張工作表的參照不受影響', () => {
    expect(adjustFormulaForChange('Sheet2!A5+A5', { axis: 'row', at: 1, count: 1 })).toBe('Sheet2!A5+A6')
  })
})

describe('adjustFormulaForChange：刪除列欄', () => {
  it('指向被刪除列的參照變成 #REF!', () => {
    expect(adjustFormulaForChange('A3*2', { axis: 'row', at: 3, count: -1 })).toBe('#REF!*2')
  })

  it('被刪除列之後的參照往前拉', () => {
    expect(adjustFormulaForChange('A5', { axis: 'row', at: 3, count: -1 })).toBe('A4')
  })

  it('刪掉範圍的一部分，範圍收縮', () => {
    expect(adjustFormulaForChange('SUM(A1:A10)', { axis: 'row', at: 3, count: -1 })).toBe('SUM(A1:A9)')
  })

  it('刪掉範圍的起點，起點變成刪除位置', () => {
    expect(adjustFormulaForChange('SUM(A3:A10)', { axis: 'row', at: 2, count: -2 })).toBe('SUM(A2:A8)')
  })

  it('整個範圍被刪掉變成 #REF!', () => {
    expect(adjustFormulaForChange('SUM(A3:A4)', { axis: 'row', at: 2, count: -5 })).toBe('SUM(#REF!)')
  })
})

describe('adjustRange：一塊格子在插入、刪除之後', () => {
  const at = (rs: number, re: number, cs: number, ce: number): CellRange => ({ rs, re, cs, ce })
  const block = at(3, 5, 2, 4)

  it('插在上面的整塊往下推，插在中間的撐大，插在下面的不動；欄也是', () => {
    expect(adjustRange(block, { axis: 'row', at: 3, count: 2 })).toEqual(at(5, 7, 2, 4))
    expect(adjustRange(block, { axis: 'row', at: 4, count: 2 })).toEqual(at(3, 7, 2, 4))
    expect(adjustRange(block, { axis: 'row', at: 6, count: 2 })).toEqual(block)
    expect(adjustRange(block, { axis: 'col', at: 1, count: 1 })).toEqual(at(3, 5, 3, 5))
  })

  it('刪掉上面的往上拉，刪掉一部分的縮小，整塊刪掉的是 null', () => {
    expect(adjustRange(block, { axis: 'row', at: 1, count: -2 })).toEqual(at(1, 3, 2, 4))
    expect(adjustRange(block, { axis: 'row', at: 5, count: -4 })).toEqual(at(3, 4, 2, 4))
    expect(adjustRange(block, { axis: 'row', at: 2, count: -2 })).toEqual(at(2, 3, 2, 4))
    expect(adjustRange(block, { axis: 'col', at: 2, count: -3 })).toBeNull()
  })

  it('整欄、整列的還是整欄、整列', () => {
    const column = at(1, Infinity, 2, 2)
    expect(adjustRange(column, { axis: 'row', at: 1, count: 3 })).toEqual(column)
    expect(adjustRange(column, { axis: 'row', at: 1, count: -3 })).toEqual(column)
    expect(adjustRange(column, { axis: 'col', at: 1, count: 1 })).toEqual(at(1, Infinity, 3, 3))
    expect(adjustRange(column, { axis: 'col', at: 2, count: -1 })).toBeNull()
    expect(adjustRange(at(4, 4, 1, Infinity), { axis: 'col', at: 1, count: 1 })).toEqual(at(4, 4, 1, Infinity))
  })
})

describe('mapRefs：換掉工作表前綴', () => {
  it('只換前綴的，參照照原樣；拿掉前綴；需要時加引號', () => {
    const to = (sheet: string | null, ref?: string) => mapRefs('一月!$A$1+B2', (found) => (found.external ? { sheet, ref } : null))
    expect(to('二月')).toBe('二月!$A$1+B2')
    expect(to('Q1 進料')).toBe("'Q1 進料'!$A$1+B2")
    expect(to(null)).toBe('$A$1+B2')
    expect(to('二月', 'C3:D4')).toBe('二月!C3:D4+B2')
  })

  it('原本沒有前綴的可以加上；#REF! 前面不寫', () => {
    expect(mapRefs('A1*2', () => ({ sheet: '一月' }))).toBe('一月!A1*2')
    expect(mapRefs('A1*2', () => ({ sheet: '一月', ref: '#REF!' }))).toBe('#REF!*2')
  })
})

describe('moveInFormula：剪下、貼上', () => {
  const rangeOf = (text: string): CellRange => {
    const [a, b = a] = text.split(':').map(parseRef)
    return { rs: a.r, re: b.r, cs: a.c, ce: b.c }
  }
  /** 把 from 剪下，貼到 to。filled 是另外有內容的格子 */
  const moved = (formula: string, from: string | CellRange, to: string, { filled = [] as string[], sheets = ['一月', '一月'], was = '一月', now = was } = {}) => {
    const range = typeof from === 'string' ? rangeOf(from) : from
    const target = parseRef(to)
    const free = (gap: CellRange) => !filled.some((ref) => hasCell(gap, parseRef(ref)))
    return moveInFormula(formula, { from: sheets[0], to: sheets[1], range, dr: target.r - range.rs, dc: target.c - range.cs, free }, was, now)
  }

  it('搬走的公式不變，指向搬走那一格的跟著過去，絕對參照也是', () => {
    // B1 的 =A1*2 搬到 C5
    expect(moved('A1*2', 'B1', 'C5')).toBe('A1*2')
    expect(moved('B1+$B$1+$B1+B$1', 'B1', 'C5')).toBe('C5+$C$5+$C5+C$5')
    expect(moved('B2+C1+"B1"', 'B1', 'C5')).toBe('B2+C1+"B1"')
  })

  it('整個範圍都搬走的跟著過去', () => {
    expect(moved('SUM(A1:B2)', 'A1:B2', 'A5')).toBe('SUM(A5:B6)')
    expect(moved('SUM(A1:A2)+B2', 'A1:B2', 'D1')).toBe('SUM(D1:D2)+E2')
    expect(moved('SUM(B2:A1)', 'A1:B2', 'A5')).toBe('SUM(B6:A5)')
  })

  it('只搬走中間的、搬到別欄的，範圍不變', () => {
    expect(moved('SUM(A1:A10)', 'A5', 'C5')).toBe('SUM(A1:A10)')
    expect(moved('SUM(A1:A10)', 'A5', 'A20')).toBe('SUM(A1:A10)')
    expect(moved('SUM(A2:A4)', 'A4', 'B4')).toBe('SUM(A2:A4)')
    expect(moved('SUM(A2:A4)', 'A4', 'B9')).toBe('SUM(A2:A4)')
    expect(moved('SUM(A1:C3)', 'A3:B3', 'A9')).toBe('SUM(A1:C3)')
    // 斜著搬走的、搬的是範圍外面的
    expect(moved('SUM(A1:D1)', 'D1', 'F3')).toBe('SUM(A1:D1)')
    expect(moved('SUM(A1:A4)', 'A6:A7', 'A9')).toBe('SUM(A1:A4)')
    expect(moved('SUM(A6:A7)', 'A2:A3', 'A1')).toBe('SUM(A6:A7)')
  })

  it('搬走頭或尾、還在同一欄（列）的，範圍撐開到還包含它', () => {
    expect(moved('SUM(A2:A4)', 'A4', 'A7')).toBe('SUM(A2:A7)')
    expect(moved('SUM(A4:A6)', 'A4', 'A2')).toBe('SUM(A2:A6)')
    expect(moved('SUM(B1:$D$1)', 'D1', 'F1')).toBe('SUM(B1:$F$1)')
    expect(moved('SUM(A4:A2)', 'A4', 'A7')).toBe('SUM(A7:A2)')
    // 緊接著的，中間沒有別的
    expect(moved('SUM(A2:A4)', 'A4', 'A5', { filled: ['A6'] })).toBe('SUM(A2:A5)')
    expect(moved('SUM(A2:B4)', 'A3:B4', 'A5')).toBe('SUM(A2:B6)')
  })

  it('中間有別的資料時不撐開：會把合計自己也加進去', () => {
    expect(moved('SUM(A1:A10)', 'A10', 'A20', { filled: ['A11'] })).toBe('SUM(A1:A10)')
    expect(moved('SUM(A4:A6)', 'A4', 'A2', { filled: ['A3'] })).toBe('SUM(A4:A6)')
    expect(moved('SUM(B1:D1)', 'D1', 'G1', { filled: ['F1'] })).toBe('SUM(B1:D1)')
    // 從第一格到最後一格都算
    for (const gap of ['A5', 'A6']) expect(moved('SUM(A2:A4)', 'A4', 'A7', { filled: [gap] })).toBe('SUM(A2:A4)')
    for (const gap of ['A3', 'A4']) expect(moved('SUM(A5:A8)', 'A8', 'A2', { filled: [gap] })).toBe('SUM(A5:A8)')
  })

  it('範圍自己裡面的、要搬到的那一格原本的、旁邊那一欄（列）的，不算中間有別的資料', () => {
    expect(moved('SUM(A2:A4)', 'A4', 'A7', { filled: ['A2', 'A3', 'A4', 'A7', 'A8', 'B5'] })).toBe('SUM(A2:A7)')
    expect(moved('SUM(A5:A8)', 'A8', 'A2', { filled: ['A1', 'A2', 'A5', 'A8'] })).toBe('SUM(A2:A8)')
    // 搬的比範圍寬
    expect(moved('SUM(A2:A4)', 'A4:C4', 'A7', { filled: ['B5'] })).toBe('SUM(A2:A7)')
    expect(moved('SUM(B1:D1)', 'D1:D3', 'G1', { filled: ['F2'] })).toBe('SUM(B1:G1)')
  })

  it('不縮小：搬到範圍裡面、另一頭的，原本的位置還算在裡面', () => {
    expect(moved('SUM(A2:A10)', 'A10', 'A5')).toBe('SUM(A2:A10)')
    expect(moved('SUM(A2:D2)', 'A2', 'C2')).toBe('SUM(A2:D2)')
  })

  it('整欄、整列', () => {
    const column = { rs: 1, re: Infinity, cs: 3, ce: 3 }
    expect(moved('SUM(C:C)+C5+$C:$C', column, 'E1')).toBe('SUM(E:E)+E5+$E:$E')
    expect(moved('SUM(A:C)', column, 'E1')).toBe('SUM(A:E)')
    expect(moved('SUM(A:C)', column, 'E1', { filled: ['D9'] })).toBe('SUM(A:C)')
    // 只搬走那一欄的幾格
    expect(moved('SUM(C:C)', 'C1:C9', 'C20')).toBe('SUM(C:C)')
    expect(moved('SUM(C:C)', 'C1:C9', 'E1')).toBe('SUM(C:C)')
    const row = { rs: 3, re: 3, cs: 1, ce: Infinity }
    expect(moved('SUM(3:3)+B3', row, 'A6')).toBe('SUM(6:6)+B6')
    expect(moved('SUM(1:3)', row, 'A6')).toBe('SUM(1:6)')
  })

  it('別張工作表裡指向它的也跟著；寫法不分大小寫', () => {
    const elsewhere = { was: '二月' }
    expect(moved('一月!B1+B1', 'B1', 'C5', elsewhere)).toBe('一月!C5+B1')
    expect(moved('SUM(一月!A2:A4)', 'A4', 'A7', elsewhere)).toBe('SUM(一月!A2:A7)')
    expect(moved('SHEET1!B1', 'B1', 'C5', { sheets: ['Sheet1', 'Sheet1'], was: 'Data' })).toBe('Sheet1!C5')
  })

  it('搬到別張工作表：指向它的寫上那一張的名稱；範圍只搬走一部分的不變', () => {
    const across = { sheets: ['一月', 'Q1 進料'] }
    expect(moved('B1*2+A1', 'B1', 'C5', across)).toBe("'Q1 進料'!C5*2+A1")
    expect(moved('SUM(A1:B2)', 'A1:B2', 'C5', across)).toBe("SUM('Q1 進料'!C5:D6)")
    expect(moved('SUM(A2:A4)', 'A4', 'A7', across)).toBe('SUM(A2:A4)')
    // 那一張裡的：原本就寫了名稱的留著
    expect(moved('一月!B1+B1', 'B1', 'C5', { ...across, was: 'Q1 進料' })).toBe("'Q1 進料'!C5+B1")
  })

  it('自己也搬到別張的：留在原本那張的寫上名稱，一起搬走的不用', () => {
    const across = { sheets: ['一月', '二月'], was: '一月', now: '二月' }
    expect(moved('A1*2', 'B1', 'C5', across)).toBe('一月!A1*2')
    expect(moved('SUM(A1:A3)+A1:A9+C3', 'A1:B3', 'D1', across)).toBe('SUM(D1:D3)+一月!A1:A9+一月!C3')
    expect(moved('二月!A1+三月!B2', 'B1', 'C5', across)).toBe('二月!A1+三月!B2')
  })
})
