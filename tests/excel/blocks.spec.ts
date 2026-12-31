import { describe, expect, it } from 'vitest'
import { useBlocks } from '@/components/library/excel/editor/blocks'
import { useSheets, type CellStyle, type SheetData } from '@/components/library/excel/editor/sheets'
import { cellRef, parseRef, type CellRange } from '@/components/library/excel/formula/cellRef'

/** 編輯器的複製、剪下、貼上：一塊格子怎麼放、公式怎麼改 */

/** "A1:B3" → 範圍 */
const area = (text: string): CellRange => {
  const [a, b = a] = text.split(':').map(parseRef)
  return { rs: a.r, re: b.r, cs: a.c, ce: b.c }
}

/** 一張工作表一組字串：一列一個，格子用 | 隔開。每一張至少 12 列 8 欄 */
function open(...tables: string[][]) {
  const book = useSheets('Sheet1', () => true)
  tables.forEach((lines, n) => {
    if (n) book.add(`Sheet${n + 1}`, book.sheets[0])
    lines.forEach((line, i) => line.split('|').forEach((raw, j) => raw && book.put(book.sheets[n], i + 1, j + 1, { raw: isNaN(+raw) ? raw : +raw })))
  })
  const blocks = useBlocks(book, ({ rows, cols }) => ({ rows: Math.max(rows, 12), cols: Math.max(cols, 8) }))
  const [first, second] = book.sheets
  return {
    book,
    blocks,
    first,
    second,
    /** 複製 from，貼到 to */
    paste: (from: string, to: string, only = false) => blocks.paste(blocks.copy(first, area(from)), first, area(to), only),
    /** 把 from 搬到 to */
    move: (from: string, to: string, sheet = first, only = false) => blocks.move(first, area(from), sheet, parseRef(to), only),
    /** 剪下 from（整列、整欄），插到第 at 列上面、第 at 欄左邊 */
    insert: (from: string, at: number, cut = true, sheet = first) => {
      const block = blocks.copy(first, area(from))
      return blocks.insert(block, cut ? block.range : null, sheet, at)
    },
  }
}

const each = (sheet: SheetData, range: string, cellAt: (r: number, c: number) => unknown): string[] => {
  const { rs, re, cs, ce } = area(range)
  return Array.from({ length: re - rs + 1 }, (_, i) => Array.from({ length: ce - cs + 1 }, (__, j) => cellAt(rs + i, cs + j) ?? '').join('|'))
}
/** 打的內容 */
const raws = (sheet: SheetData, range: string) => each(sheet, range, (r, c) => sheet.cells[cellRef(r, c)]?.raw)
const styleOf = (sheet: SheetData, ref: string): CellStyle | undefined => sheet.cells[ref]?.style
const setStyle = (sheet: SheetData, ref: string, style: CellStyle, put: (sheet: SheetData, r: number, c: number, cell: object) => void) => {
  const { r, c } = parseRef(ref)
  put(sheet, r, c, { ...sheet.cells[ref], style })
}
const merged = (sheet: SheetData, ...ranges: string[]) => {
  sheet.merges = Object.fromEntries(ranges.map(area).map(({ rs, re, cs, ce }) => [cellRef(rs, cs), { r: rs, c: cs, rows: re - rs + 1, cols: ce - cs + 1 }]))
}
const merges = (sheet: SheetData) => Object.values(sheet.merges).map(({ r, c, rows, cols }) => `${cellRef(r, c)}:${cellRef(r + rows - 1, c + cols - 1)}`).sort()

describe('複製、貼上', () => {
  it('公式的相對參照跟著平移，格式一起；空白的也貼，那裡原本的清掉', () => {
    const { book, first, paste } = open(['10|=A1*2|x|y', '20||z|w'])
    setStyle(first, 'B1', { bold: true, numFmt: '0.0' }, book.put)
    expect(paste('A1:B2', 'C1')).toEqual(area('C1:D2'))
    expect(raws(first, 'A1:D2')).toEqual(['10|=A1*2|10|=C1*2', '20||20|'])
    expect(styleOf(first, 'D1')).toEqual({ bold: true, numFmt: '0.0' })
    expect('D2' in first.cells).toBe(false)
    // 算一步
    book.undo()
    expect(raws(first, 'A1:D2')).toEqual(['10|=A1*2|x|y', '20||z|w'])
  })

  it('選的剛好是好幾份就鋪滿，不然只貼一份；比表格大的照樣全部貼上', () => {
    const { first, paste } = open(['1|5', '2|6'])
    expect(paste('A1', 'C1:D2')).toEqual(area('C1:D2'))
    expect(raws(first, 'C1:D2')).toEqual(['1|1', '1|1'])
    expect(paste('A1:A2', 'E1:F4')).toEqual(area('E1:F4'))
    expect(raws(first, 'E1:F4')).toEqual(['1|1', '2|2', '1|1', '2|2'])
    expect(paste('A1:B2', 'A5:C7')).toEqual(area('A5:B6'))
    expect(raws(first, 'A5:C7')).toEqual(['1|5|', '2|6|', '||'])
    paste('A1:A2', 'A12')
    expect([first.rows, raws(first, 'A12:A13')]).toEqual([13, ['1', '2']])
  })

  it('只貼上值：是複製當時的結果，格式照貼到的那一格；沒有設過格式的，日期的格式跟著，別的不跟', () => {
    const { book, blocks, first } = open(['10|=A1*2|=DATE(2026,12,30)|0.5', '|x|'])
    setStyle(first, 'B2', { bold: true }, book.put)
    setStyle(first, 'D1', { numFmt: '0%' }, book.put)
    const block = blocks.copy(first, area('A1:D1'))
    book.put(first, 1, 1, { raw: 99 })
    blocks.paste(block, first, area('A2'), true)
    expect(raws(first, 'A2:D2')).toEqual(['10|20|46386|0.5'])
    expect([styleOf(first, 'B2'), styleOf(first, 'C2'), styleOf(first, 'D2')]).toEqual([{ bold: true }, { numFmt: 'yyyy-mm-dd' }, undefined])
    book.undo()
    expect(raws(first, 'A2:D2')).toEqual(['|x||'])
  })

  it('合併的照樣合併；貼到合併的格子上，照複製的那樣，不會有藏在底下的', () => {
    const { first, paste } = open(['甲||x', '1|2|', '|||'])
    merged(first, 'A1:B1')
    paste('A1:B1', 'A6')
    expect(merges(first)).toEqual(['A1:B1', 'A6:B6'])
    // 🔧 原本 2 在合併的底下，看不到，加總卻算進去
    paste('A2:B2', 'A1')
    expect([merges(first), raws(first, 'A1:B1')]).toEqual([['A6:B6'], ['1|2']])
    // 鋪滿的每一份都是
    paste('A6:B6', 'C5:D7')
    expect(merges(first)).toEqual(['A6:B6', 'C5:D5', 'C6:D6', 'C7:D7'])
  })

  it('只有一格的：貼到合併的格子還是合併，蓋住的不放', () => {
    const { first, paste } = open(['甲||x', '1|2|', '3|4|'])
    merged(first, 'A1:B1')
    paste('C1', 'A1')
    expect([merges(first), raws(first, 'A1:B1')]).toEqual([['A1:B1'], ['x|']])
    paste('A2', 'A1:B3')
    expect([merges(first), raws(first, 'A1:B3')]).toEqual([['A1:B1'], ['1|', '1|1', '1|1']])
    paste('C1', 'A1:B3', true)
    expect([merges(first), raws(first, 'A1:B3')]).toEqual([['A1:B1'], ['x|', 'x|x', 'x|x']])
  })

  it('只貼上值：內容要放到合併的底下才拆開，是空的就不用', () => {
    const { first, paste } = open(['甲||', '1|2|', '3||'])
    merged(first, 'A1:B1')
    paste('A3:B3', 'A1', true)
    expect([merges(first), raws(first, 'A1:B1')]).toEqual([['A1:B1'], ['3|']])
    paste('A2:B2', 'A1', true)
    expect([merges(first), raws(first, 'A1:B1')]).toEqual([[], ['1|2']])
  })

  it('不是整欄、整列的，寬度、高度不跟著；合併只複製到一部分的不算', () => {
    const { first, paste } = open(['1|2|3', '4|5|6'])
    first.colWidths = { 1: 140 }
    first.rowHeights = { 1: 54 }
    merged(first, 'A1:B1')
    paste('A1:B2', 'D5')
    // 到最下面、最右邊，不過不是從頭開始
    paste('A2:B12', 'F1')
    paste('B1:H2', 'B9')
    expect([first.colWidths, first.rowHeights]).toEqual([{ 1: 140 }, { 1: 54 }])
    paste('A1', 'D7')
    expect(merges(first)).toEqual(['A1:B1', 'D5:E5'])
  })

  it('整欄的寬度一起，沒有調過的也照樣；整列的高度也是', () => {
    const { book, first, paste } = open(['1|2|3', '4|5|6'])
    first.colWidths = { 1: 150, 3: 40 }
    first.rowHeights = { 1: 60 }
    paste('A1:B12', 'C1')
    expect([first.colWidths, raws(first, 'C1:D2')]).toEqual([{ 1: 150, 3: 150 }, ['1|2', '4|5']])
    paste('B1:B12', 'A1:C12')
    expect(first.colWidths).toEqual({})
    paste('A1:H1', 'A5:H6')
    expect(first.rowHeights).toEqual({ 1: 60, 5: 60, 6: 60 })
    // 只有幾格的不動
    paste('A1:H1', 'A8')
    first.rowHeights = { ...first.rowHeights, 9: 80 }
    paste('A1', 'A9')
    expect(first.rowHeights).toEqual({ 1: 60, 5: 60, 6: 60, 8: 60, 9: 80 })
    while (book.canUndo.value) book.undo()
    expect([first.colWidths, first.rowHeights]).toEqual([{ 1: 150, 3: 40 }, { 1: 60 }])
  })
})

describe('貼上文字', () => {
  const rows = (...lines: string[]) => lines.map((line) => line.split('|'))

  it('一列一列放；空白的清空，格式留著；短的那一列後面不動', () => {
    const { book, blocks, first } = open(['a|b|c', 'd|e|f'])
    setStyle(first, 'B1', { bold: true }, book.put)
    expect(blocks.pasteText(rows('1||3', '4'), first, { r: 1, c: 1 })).toEqual(area('A1:C2'))
    expect([raws(first, 'A1:C2'), styleOf(first, 'B1')]).toEqual([['1||3', '4|e|f'], { bold: true }])
    book.undo()
    expect(raws(first, 'A1:C2')).toEqual(['a|b|c', 'd|e|f'])
  })

  it('貼到合併的格子：要放到底下的才拆開', () => {
    const { book, blocks, first } = open(['甲||x', '乙||y'])
    merged(first, 'A1:B1', 'A2:B2', 'A5:A6')
    blocks.pasteText(rows('1|2|3', '4||6'), first, { r: 1, c: 1 })
    expect([merges(first), raws(first, 'A1:C2')]).toEqual([['A2:B2', 'A5:A6'], ['1|2|3', '4||6']])
    book.undo()
    expect([merges(first), raws(first, 'A1:C2')]).toEqual([['A1:B1', 'A2:B2', 'A5:A6'], ['甲||x', '乙||y']])
  })
})

describe('剪下、貼上：搬過去', () => {
  it('搬走的公式不變，指向它的跟著過去；原本那裡空出來。復原一次就回來', () => {
    const { book, first, move } = open(['10|=A1*2||=B1', '20'])
    setStyle(first, 'B1', { bold: true }, book.put)
    expect(move('B1', 'C5')).toEqual(area('C5'))
    expect([raws(first, 'A1:D1'), raws(first, 'A5:D5')]).toEqual([['10|||=C5'], ['||=A1*2|']])
    expect([book.valueOf(first, 5, 3), book.valueOf(first, 1, 4)]).toEqual([20, 20])
    expect([styleOf(first, 'C5'), 'B1' in first.cells]).toEqual([{ bold: true }, false])
    book.undo()
    expect([raws(first, 'A1:D1'), raws(first, 'A5:D5'), styleOf(first, 'B1')]).toEqual([['10|=A1*2||=B1'], ['|||'], { bold: true }])
  })

  it('一起搬走的互相指著，加總的範圍跟著；搬到疊在一起的地方也是', () => {
    const { first, move } = open(['1|=A1+1|=SUM(A1:B1)|=SUM(A1:B2)', '3|=A2+1|x', 'y|y|y'])
    move('A1:B2', 'A2')
    expect(raws(first, 'A1:D3')).toEqual(['||=SUM(A2:B2)|=SUM(A2:B3)', '1|=A2+1|x|', '3|=A3+1|y|'])
  })

  it('範圍的頭或尾搬走時撐開；中間有別的資料時不動', () => {
    const { first, move } = open(['1|=SUM(A1:A3)|1|=SUM(C1:C3)', '2||2|', '3||3|', '||合計|'])
    move('A3', 'A6')
    move('C3', 'C6')
    expect(raws(first, 'B1:D1')).toEqual(['=SUM(A1:A6)|1|=SUM(C1:C3)'])
  })

  it('搬到別張工作表：每一張的公式都指得到', () => {
    const { book, first, second, move } = open(['10|=A1*2|=B1', '|x'], ['=Sheet1!B1|=B1'])
    move('B1', 'C3', second)
    expect([raws(first, 'A1:C1'), raws(second, 'A1:B1'), raws(second, 'C3')]).toEqual([['10||=Sheet2!C3'], ['=Sheet2!C3|=B1'], ['=Sheet1!A1*2']])
    expect([book.valueOf(first, 1, 3), book.valueOf(second, 1, 1), book.valueOf(second, 3, 3)]).toEqual([20, 20, 20])
    expect(book.undo()).toBe(second)
    expect([raws(first, 'A1:C1'), raws(second, 'A1:B1'), raws(second, 'C3')]).toEqual([['10|=A1*2|=B1'], ['=Sheet1!B1|=B1'], ['']])
  })

  it('合併的一起搬；搬到合併的格子上，照搬過去的那樣', () => {
    const { first, move } = open(['甲||x|', '1|2||', '|||'])
    merged(first, 'A1:B1', 'C1:D1')
    move('A1:B1', 'A6')
    expect(merges(first)).toEqual(['A6:B6', 'C1:D1'])
    move('A2:B2', 'C1')
    expect([merges(first), raws(first, 'A1:D2')]).toEqual([['A6:B6'], ['||1|2', '|||']])
    // 只有一格的放進合併的格子，還是合併
    move('D1', 'A6')
    expect([merges(first), raws(first, 'A6:B6')]).toEqual([['A6:B6'], ['2|']])
  })

  it('剪下之後才合併的，跨到外面的不搬走', () => {
    const { first, move } = open(['a', '', 'c', '|d'])
    merged(first, 'A1:A2')
    move('A2:B2', 'D5')
    expect(merges(first)).toEqual(['A1:A2'])
    move('A3:B4', 'D7')
    expect([merges(first), raws(first, 'D7:E8')]).toEqual([['A1:A2'], ['c|', '|d']])
  })

  it('只搬內容：公式換成結果，格式照那一格；原本的一樣空出來', () => {
    const { book, first, move } = open(['10|=A1*2|=B1', 'x'])
    setStyle(first, 'B1', { bold: true }, book.put)
    setStyle(first, 'A2', { italic: true }, book.put)
    move('B1', 'A2', first, true)
    expect([raws(first, 'A1:C2'), styleOf(first, 'A2')]).toEqual([['10||=A2', '20||'], { italic: true }])
  })

  it('整欄：=SUM(B:B) 跟著過去，寬度也是', () => {
    const { first, move } = open(['1|2|=SUM(B:B)', '3|4|=B2'])
    first.colWidths = { 2: 200 }
    move('B1:B12', 'E1')
    expect([raws(first, 'A1:E2'), first.colWidths[5]]).toEqual([['1||=SUM(E:E)||2', '3||=E2||4'], 200])
  })

  it.each([1, 2, 3, 4, 5, 6])('隨便搬十五次，在兩張表之間：每一格算出來的都跟原本一樣（%i）', (seed) => {
    const { pick, book, blocks, cells } = random(seed)
    const { sheets } = book
    for (let i = 0; i < 15; i++) {
      // 搬到沒有用過的地方：蓋掉的、原本是空的那幾格，算出來的本來就會變
      const [from, to] = [cells[pick(60)].at, { sheet: sheets[pick(2)], r: 20 + i * 10, c: 1 + pick(9) }]
      const range = { rs: from.r, re: from.r + pick(3), cs: from.c, ce: from.c + pick(3) }
      const { sheet } = from
      blocks.move(sheet, range, to.sheet, to)
      for (const cell of cells) {
        const { sheet: on, r, c } = cell.at
        if (on === sheet && range.rs <= r && r <= range.re && range.cs <= c && c <= range.ce) cell.at = { sheet: to.sheet, r: r - range.rs + to.r, c: c - range.cs + to.c }
      }
      expect(cells.map(({ at }) => book.valueOf(at.sheet, at.r, at.c)), `第 ${i + 1} 次`).toEqual(cells.map(({ was }) => was))
    }
  })
})

/** 兩張隨便填的表，公式都只看單獨一格。同一組種子每次都一樣 */
function random(seed: number) {
  let state = seed
  const pick = (max: number) => {
    state = (state * 1103515245 + 12345) % 2147483648
    return Math.floor((state / 2147483648) * max)
  }
  const ref = () => `${pick(3) ? '' : `Sheet${1 + pick(2)}!`}${pick(2) ? '$' : ''}${'ABCDE'[pick(5)]}${pick(2) ? '$' : ''}${1 + pick(6)}`
  const table = () => Array.from({ length: 6 }, () => Array.from({ length: 5 }, () => [String(1 + pick(99)), `=${ref()}*2+${ref()}`, `=${ref()}&"A1"`][pick(3)]).join('|'))
  const { book, blocks } = open(table(), table())
  /** 原本的每一格：現在在哪裡、本來算出多少 */
  const cells = book.sheets.flatMap((sheet) => Array.from({ length: 30 }, (_, i) => ({ sheet, r: 1 + Math.floor(i / 5), c: 1 + (i % 5) })).map((at) => ({ at, was: book.valueOf(sheet, at.r, at.c) })))
  expect(new Set(cells.map(({ was }) => was)).size).toBeGreaterThan(20)
  return { pick, book, blocks, cells }
}

describe('整列、整欄插進別的列中間', () => {
  const LIST = ['品名|數量', 'A|1', 'B|2', 'C|3', '合計|=SUM(B2:B4)|=B4']

  it('剪下的：原本那幾列拿掉，合計還是加那幾列，指向它的跟著過去', () => {
    const { book, first, insert } = open(LIST)
    expect(insert('A4:H4', 2).to).toBe(2)
    expect(raws(first, 'A1:C6')).toEqual(['品名|數量|', 'C|3|', 'A|1|', 'B|2|', '合計|=SUM(B2:B4)|=B2', '||'])
    expect(book.valueOf(first, 5, 2)).toBe(6)
    // 算一步
    book.undo()
    expect(raws(first, 'A1:C5')).toEqual([...LIST.slice(0, 4).map((line) => `${line}|`), LIST[4]])
    expect(insert('A2:H3', 5).to).toBe(3)
    expect(raws(first, 'A1:C6')).toEqual(['品名|數量|', 'C|3|', 'A|1|', 'B|2|', '合計|=SUM(B2:B4)|=B2', '||'])
  })

  it('剪下的，插到別張：原本那幾列拿掉', () => {
    const { book, first, second, insert } = open(LIST, ['品名|數量', 'D|4', '合計|=SUM(B2:B2)'])
    expect(insert('A3:H4', 2, true, second).to).toBe(2)
    expect(raws(second, 'A1:B6')).toEqual(['品名|數量', 'B|2', 'C|3', 'D|4', '合計|=SUM(B4:B4)', '|'])
    expect(raws(first, 'A1:C4')).toEqual(['品名|數量|', 'A|1|', '合計|=SUM(B2:B2)|=Sheet2!B3', '||'])
    book.undo()
    expect([raws(first, 'A4:B5'), raws(second, 'A3:B4')]).toEqual([['C|3', '合計|=SUM(B2:B4)'], ['合計|=SUM(B2:B2)', '|']])
  })

  it('複製的：原本的往下推，公式照插到的那一列；接著可以再插', () => {
    const { book, blocks, first, insert } = open(['A|1|=B1*2', 'B|2|=B2*2', 'C|3|=B3*2', '合計|=SUM(B1:B3)'])
    const { to, block } = insert('A3:H3', 2, false)
    expect(to).toBe(2)
    expect(raws(first, 'A1:C5')).toEqual(['A|1|=B1*2', 'C|3|=B2*2', 'B|2|=B3*2', 'C|3|=B4*2', '合計|=SUM(B1:B4)|'])
    // 它自己被推到第 4 列了
    expect([block.range.rs, block.range.re]).toEqual([4, 4])
    expect(blocks.insert(block, null, first, 1).to).toBe(1)
    expect(raws(first, 'A1:C2')).toEqual(['C|3|=B1*2', 'A|1|=B2*2'])
    book.undo()
    book.undo()
    expect(raws(first, 'A1:C4')).toEqual(['A|1|=B1*2', 'B|2|=B2*2', 'C|3|=B3*2', '合計|=SUM(B1:B3)|'])
  })

  it('複製的，插到別張', () => {
    const { first, second, insert } = open(['1|=A1+$A$2', '2|'], ['x', 'y|=Sheet1!B1'])
    insert('A1:H1', 2, false, second)
    expect(raws(second, 'A1:B3')).toEqual(['x|', '1|=A2+$A$2', 'y|=Sheet1!B1'])
    expect(raws(first, 'A1:B2')).toEqual(['1|=A1+$A$2', '2|'])
  })

  it('整欄也是；寬度、合併的一起', () => {
    const { first, insert } = open(['A|B|C|D', '1|2|3|=C2'])
    first.colWidths = { 3: 150 }
    merged(first, 'C3:C4')
    expect(insert('C1:C12', 1).to).toBe(1)
    expect([raws(first, 'A1:D2'), first.colWidths, merges(first)]).toEqual([['C|A|B|D', '3|1|2|=A2'], { 1: 150 }, ['A3:A4']])
    insert('A1:B12', 4, false)
    expect([raws(first, 'A1:F2'), first.colWidths, merges(first)]).toEqual([['C|A|B|C|A|D', '3|1|2|3|1|=A2'], { 1: 150, 4: 150 }, ['A3:A4', 'D3:D4']])
  })

  it.each([1, 2, 3, 4, 5, 6])('隨便插十五次，剪下的、複製的，在兩張表之間：原本的每一格算出來的都不變（%i）', (seed) => {
    const { pick, book, blocks, cells } = random(seed)
    const { sheets } = book
    for (let i = 0; i < 15; i++) {
      const [axis, whole] = pick(2) ? (['r', { cs: 1, ce: Infinity }] as const) : (['c', { rs: 1, re: Infinity }] as const)
      const [from, to] = [sheets[pick(2)], sheets[pick(2)]]
      const [first, count, cut] = [1 + pick(6), 1 + pick(3), pick(3) > 0]
      const last = first + count - 1
      let at = 1 + pick(8)
      if (from === to && at > first && at <= last) at = first
      const source = { ...whole, ...(axis === 'r' ? { rs: first, re: last } : { cs: first, ce: last }) } as CellRange
      const { to: landed } = blocks.insert(blocks.copy(from, source), cut ? source : null, to, at)
      for (const { at: cell } of cells) {
        const [n, on] = [cell[axis], cell.sheet]
        if (cut && on === from && n >= first && n <= last) {
          cell.sheet = to
          cell[axis] = n - first + landed
          continue
        }
        cell[axis] += (on === to && n >= at ? count : 0) - (cut && on === from && n > last ? count : 0)
      }
      expect(cells.map(({ at }) => book.valueOf(at.sheet, at.r, at.c)), `第 ${i + 1} 次`).toEqual(cells.map(({ was }) => was))
    }
  })

  it('整列的高度一起', () => {
    const { first, insert } = open(['A', 'B', 'C'])
    first.rowHeights = { 3: 60 }
    insert('A3:H3', 1)
    expect([raws(first, 'A1:A3'), first.rowHeights]).toEqual([['C', 'A', 'B'], { 1: 60 }])
    insert('A1:H1', 4, false)
    expect([raws(first, 'A1:A4'), first.rowHeights]).toEqual([['C', 'A', 'B', 'C'], { 1: 60, 4: 60 }])
  })
})
