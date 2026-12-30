import { describe, expect, it } from 'vitest'
import { computed, watchEffect } from 'vue'
import { cellsFrom, movedBy, useSheets, withoutStyle, withRaw, type CellData, type SheetData } from '@/components/library/excel/editor/sheets'
import { textFinder } from '@/components/library/excel/editor/find'
import { cellRef } from '@/components/library/excel/formula/cellRef'
import { textWidth } from '@/components/library/shared/textClip'

/** 編輯器的工作表：內容、公式的值、復原 */

const book = (formulas = true) => useSheets('Sheet1', () => formulas)
type Book = ReturnType<typeof useSheets>

/** 改一格，算一步 */
function write(b: Book, sheet: SheetData, ref: [number, number], raw: string | number) {
  b.begin(sheet)
  b.put(sheet, ...ref, withRaw(sheet.cells[cellRef(...ref)], raw))
}
const raws = (sheet: SheetData) => Object.fromEntries(Object.entries(sheet.cells).map(([key, cell]) => [key, cell.raw]))

describe('復原、重做', () => {
  /** 同一組種子每次都一樣 */
  function random(seed: number) {
    let state = seed
    return (max: number) => {
      state = (state * 1103515245 + 12345) % 2147483648
      return Math.floor((state / 2147483648) * max)
    }
  }
  /** 每一張表現在的樣子，另外存一份 */
  const snapshot = (b: Book) => JSON.parse(JSON.stringify(b.sheets)) as SheetData[]

  function act(b: Book, pick: (max: number) => number) {
    const sheet = b.sheets[pick(b.sheets.length)]
    const at = (): [number, number] => [1 + pick(8), 1 + pick(5)]
    const cell = (): CellData | undefined =>
      [
        { raw: pick(100) },
        { raw: `文字${pick(9)}`, style: { bold: true } },
        { raw: `=A${1 + pick(8)}+$B$2` },
        { raw: `=Data!A${1 + pick(8)}`, style: { numFmt: '0.00' } },
        { style: { italic: true } },
        undefined,
      ][pick(6)]
    const kind = pick(6)
    if (kind === 5) return b.restructure(sheet, { axis: pick(2) ? 'row' : 'col', at: 1 + pick(6), count: (pick(2) ? 1 : -1) * (1 + pick(3)) })
    b.begin(sheet)
    if (kind === 4) {
      const [r, c] = at()
      Object.assign(sheet, [
        { colWidths: { ...sheet.colWidths, [c]: 60 + pick(100) } },
        { rowHeights: { ...sheet.rowHeights, [r]: 24 + pick(40) } },
        { merges: { ...sheet.merges, [cellRef(r, c)]: { r, c, rows: 2, cols: 1 } } },
        { freezeRows: pick(3), freezeCols: pick(3) },
      ][pick(4)])
      return
    }
    // 換上去的都凍起來：改內容一定是換新的，不會改到別的步驟記著的那一個
    for (let i = 0; i <= kind * 4; i++) {
      const next = cell()
      b.put(sheet, ...at(), next && Object.freeze(next))
    }
  }

  it.each([1, 2, 3, 4, 5])('隨便改九十步：一步一步復原、重做，每一步都跟當時一模一樣（%i）', (seed) => {
    const pick = random(seed)
    const b = book()
    b.add('Data')
    b.add('備註')
    const seen = [snapshot(b)]
    for (let i = 0; i < 90; i++) {
      act(b, pick)
      seen.push(snapshot(b))
    }
    let at = 90
    const step = (back: boolean) => {
      ;(back ? b.undo : b.redo)()
      at += back ? -1 : 1
      expect(snapshot(b), `${back ? '復原' : '重做'}到第 ${at} 步`).toEqual(seen[at])
    }
    // 來來回回走一走，再一路到底
    for (let i = 0; i < 100; i++) if (at < 90 || i % 2 === 0) step(at === 90 || pick(5) < 3)
    while (at) step(true)
    expect(b.canUndo.value).toBe(false)
    expect(b.undo()).toBeUndefined()
    while (at < 90) step(false)
    expect(b.canRedo.value).toBe(false)
  })

  it('傳回改到的是哪一張表；重新改了就不能再重做', () => {
    const b = book()
    b.add('Sheet2')
    const [first, second] = b.sheets
    write(b, first, [1, 1], 'a')
    write(b, second, [1, 1], 'b')
    expect(b.undo()).toBe(second)
    expect(b.undo()).toBe(first)
    expect(b.redo()).toBe(first)
    expect(b.canRedo.value).toBe(true)
    write(b, first, [2, 1], 'c')
    expect(b.canRedo.value).toBe(false)
    expect(b.redo()).toBeUndefined()
  })

  it('最多一百步', () => {
    const b = book()
    for (let i = 1; i <= 130; i++) write(b, b.sheets[0], [1, 1], i)
    let steps = 0
    while (b.undo()) steps++
    expect(steps).toBe(100)
    expect(raws(b.sheets[0])).toEqual({ A1: 30 })
  })

  it('插入一列：別張表指向它的公式一起改、一起復原', () => {
    const b = book()
    b.add('Report')
    const [data, report] = b.sheets
    write(b, data, [3, 1], 9)
    write(b, report, [1, 1], '=Sheet1!A3*2')
    b.restructure(data, { axis: 'row', at: 2, count: 2 })
    expect(raws(data)).toEqual({ A5: 9 })
    expect(raws(report)).toEqual({ A1: '=Sheet1!A5*2' })
    expect(b.valueOf(report, 1, 1)).toBe(18)
    expect([data.rows, data.cols]).toEqual([5, 1])
    b.undo()
    expect(raws(report)).toEqual({ A1: '=Sheet1!A3*2' })
    expect(data.rows).toBe(3)
  })

  it('取消（拖到一半被系統收走）：回到原狀，不留紀錄，也不能重做', () => {
    const b = book()
    const [sheet] = b.sheets
    write(b, sheet, [1, 1], 'a')
    b.begin(sheet)
    sheet.colWidths = { 1: 200 }
    b.cancel()
    expect(sheet.colWidths).toEqual({})
    expect(b.canRedo.value).toBe(false)
    b.undo()
    expect(raws(sheet)).toEqual({})
    // 沒有可以取消的
    expect(() => book().cancel()).not.toThrow()
  })
})

describe('改名、刪除工作表', () => {
  function linked() {
    const b = book()
    b.add('Data')
    const [report, data] = b.sheets
    write(b, data, [1, 1], 5)
    write(b, report, [1, 1], '=Data!A1+1')
    write(b, report, [1, 1], '=Data!A1+2')
    b.restructure(report, { axis: 'row', at: 1, count: 1 })
    return { b, report, data }
  }

  it('改名：公式跟著改，復原回來的也是新的名稱', () => {
    const { b, report, data } = linked()
    b.rename(data, '原料')
    expect(raws(report)).toEqual({ A2: '=原料!A1+2' })
    b.undo()
    expect(raws(report)).toEqual({ A1: '=原料!A1+2' })
    expect(b.valueOf(report, 1, 1)).toBe(7)
    b.undo()
    expect(raws(report)).toEqual({ A1: '=原料!A1+1' })
    b.redo()
    expect(raws(report)).toEqual({ A1: '=原料!A1+2' })
    // 名稱一樣的不算改
    b.rename(data, '原料')
    expect(b.canRedo.value).toBe(true)
  })

  it('刪除：指向它的是 #REF!，它的復原紀錄丟掉，別張的留著', () => {
    const { b, report, data } = linked()
    write(b, data, [2, 1], 6)
    b.remove(data)
    expect(b.sheets).toHaveLength(1)
    expect(raws(report)).toEqual({ A2: '=#REF!+2' })
    expect(b.undo()).toBe(report)
    expect(raws(report)).toEqual({ A1: '=#REF!+2' })
    b.undo()
    b.undo()
    expect(raws(report)).toEqual({})
    expect(b.undo()).toBeUndefined()
  })

  it('複製：放在它後面，本來找不到的工作表就找得到了；換位置的還是同一張', () => {
    const { b, report, data } = linked()
    const shown = computed(() => b.valueOf(data, 1, 2))
    write(b, data, [1, 2], "='Sheet1 (2)'!A2")
    expect(shown.value).toBe('#REF!')
    b.duplicate(report, 'Sheet1 (2)')
    expect(b.sheets.map((sheet) => sheet.name)).toEqual(['Sheet1', 'Sheet1 (2)', 'Data'])
    expect(shown.value).toBe(7)
    b.reorder(data, 0)
    expect(b.sheets.map((sheet) => sheet.name)).toEqual(['Data', 'Sheet1', 'Sheet1 (2)'])
    write(b, data, [1, 1], 10)
    expect(shown.value).toBe(12)
    expect(b.undo()).toBe(data)
  })

  it('新增、改名之後，本來找不到的工作表就找得到了', () => {
    const b = book()
    const [sheet] = b.sheets
    write(b, sheet, [1, 1], '=Stock!A1')
    const shown = computed(() => b.valueOf(sheet, 1, 1))
    expect(shown.value).toBe('#REF!')
    b.add('Stock')
    expect(shown.value).toBe(0)
    b.rename(b.sheets[1], 'Other')
    write(b, sheet, [1, 1], '=Stock!A1')
    expect(shown.value).toBe('#REF!')
  })
})

describe('值與顯示', () => {
  it('公式跟著參照的格子變；不算公式時照原樣', () => {
    const b = book()
    const [sheet] = b.sheets
    write(b, sheet, [1, 1], 2)
    write(b, sheet, [1, 2], '=A1*3')
    const shown = computed(() => b.valueOf(sheet, 1, 2))
    expect(shown.value).toBe(6)
    write(b, sheet, [1, 1], 5)
    expect(shown.value).toBe(15)
    b.undo()
    expect(shown.value).toBe(6)

    const off = book(false)
    write(off, off.sheets[0], [1, 1], '=1+1')
    expect(off.valueOf(off.sheets[0], 1, 1)).toBe('=1+1')
  })

  it('寫錯的公式顯示原式；數字格式、日期函式照格式顯示', () => {
    const b = book()
    const [sheet] = b.sheets
    write(b, sheet, [1, 1], '=1+')
    expect(b.textOf(sheet, 1, 1)).toBe('=1+')
    b.put(sheet, 1, 2, { raw: 1234.5, style: { numFmt: '#,##0.00' } })
    expect(b.textOf(sheet, 1, 2)).toBe('1,234.50')
    b.put(sheet, 1, 3, { raw: '=DATE(2026,3,1)' })
    expect(b.textOf(sheet, 1, 3)).toBe('2026-03-01')
    expect(b.textOf(sheet, 9, 9)).toBe('')
  })

  it('別的格子變了，只看到不是公式那一格的不用重畫；看到公式的才要', () => {
    const b = book()
    const [sheet] = b.sheets
    write(b, sheet, [1, 1], 1)
    write(b, sheet, [1, 2], '=A1')
    const runs = { plain: 0, formula: 0 }
    const stop = [
      watchEffect(() => (runs.plain++, b.textOf(sheet, 1, 1)), { flush: 'sync' }),
      watchEffect(() => (runs.formula++, b.textOf(sheet, 1, 2)), { flush: 'sync' }),
    ]
    for (let r = 2; r <= 9; r++) write(b, sheet, [r, 1], r)
    expect(runs).toEqual({ plain: 1, formula: 9 })
    stop.forEach((end) => end())
  })

  it('沒有人在看的時候改一千格，公式不用跟著重算', () => {
    const b = book()
    const [sheet] = b.sheets
    write(b, sheet, [1, 2], '=SUM(A1:A1000)')
    let runs = 0
    const shown = computed(() => (runs++, b.valueOf(sheet, 1, 2)))
    expect(shown.value).toBe(0)
    b.begin(sheet)
    for (let r = 1; r <= 1000; r++) b.put(sheet, r, 1, { raw: 1 })
    expect(shown.value).toBe(1000)
    expect(runs).toBe(2)
  })
})

describe('用到第幾列、第幾欄', () => {
  it('有內容才算，只有格式的不算；清掉不變少，復原才會', () => {
    const b = book()
    const [sheet] = b.sheets
    b.begin(sheet)
    b.put(sheet, 50, 9, { style: { bold: true } })
    expect([sheet.rows, sheet.cols]).toEqual([0, 0])
    write(b, sheet, [40, 3], 'x')
    expect([sheet.rows, sheet.cols]).toEqual([40, 3])
    write(b, sheet, [40, 3], '')
    expect([sheet.rows, sheet.cols]).toEqual([40, 3])
    b.undo()
    b.undo()
    expect([sheet.rows, sheet.cols]).toEqual([0, 0])
  })
})

describe('v-model 的資料', () => {
  it('換成新的：公式的值、中間的空白列都在；以前的不能復原', () => {
    const b = book()
    const [sheet] = b.sheets
    write(b, sheet, [1, 1], '舊的')
    b.load(sheet, [{ A: 2, B: '=A1*2' }, {}, { C: 'x', D: '', E: null, F: undefined }], 26)
    expect(b.canUndo.value).toBe(false)
    expect(b.rowsOf(sheet)).toEqual([{ A: 2, B: 4 }, {}, { C: 'x' }])
    expect([sheet.rows, sheet.cols]).toEqual([3, 3])
    write(b, sheet, [3, 3], '')
    expect(b.rowsOf(sheet)).toEqual([{ A: 2, B: 4 }])
  })

  it('欄寬、列高留著；合併範圍蓋住新的內容時拆開', () => {
    const b = book()
    const [sheet] = b.sheets
    sheet.colWidths = { 1: 200 }
    sheet.merges = { A1: { r: 1, c: 1, rows: 1, cols: 3 }, A5: { r: 5, c: 1, rows: 2, cols: 1 } }
    b.load(sheet, [{ A: 1, C: 2 }, {}, {}, {}, { A: 3 }], 26)
    expect(Object.keys(sheet.merges)).toEqual(['A5'])
    expect(sheet.colWidths).toEqual({ 1: 200 })
  })

  it('欄名以外的鍵不放進去，說得出是哪幾個', () => {
    const keys = (row: Record<string, unknown>, cols = 26) => {
      const { cells, strange } = cellsFrom([row], cols)
      return { cells: Object.keys(cells), strange }
    }
    expect(keys({ A: 1, z: 1, AA: 1, XF: 1 })).toEqual({ cells: ['A1', 'Z1', 'AA1', 'XF1'], strange: [] })
    // 小寫的兩個字母：在看得到的範圍裡才當成欄名
    expect(keys({ A: 1, ab: 1 })).toEqual({ cells: ['A1'], strange: ['ab'] })
    expect(keys({ A: 1, ab: 1 }, 30)).toEqual({ cells: ['A1', 'AB1'], strange: [] })
    // 混著別的鍵，多半是還沒轉換的資料：ID 不是第 238 欄
    expect(keys({ ID: 1, lot: 1, B: 1 })).toEqual({ cells: ['B1'], strange: ['lot'] })
    expect(keys({ 品名: 1, A1: 1 })).toEqual({ cells: [], strange: ['品名', 'A1'] })
  })
})

describe('尋找', () => {
  const at = (b: Book, text: string, { formulas = false, within, ...options }: { formulas?: boolean; within?: [number, number, number, number]; exact?: boolean; whole?: boolean } = {}) =>
    b
      .search(b.sheets[0], textFinder(text, options)!, formulas, within && { rs: within[0], cs: within[1], re: within[2], ce: within[3] })
      .map(({ r, c, typed }) => `${cellRef(r, c)}${typed ? '' : '*'}`)

  it('從左到右、從上到下；數字也找得到；只看範圍裡的', () => {
    const b = book()
    b.load(b.sheets[0], [{ A: 'LOT-1', C: 21 }, {}, { B: 'lot-12', C: '第 1 站' }], 26)
    expect(at(b, '1')).toEqual(['A1', 'C1', 'B3', 'C3'])
    expect(at(b, 'lot')).toEqual(['A1', 'B3'])
    expect(at(b, '1', { within: [1, 3, 3, 3] })).toEqual(['C1', 'C3'])
    expect(at(b, '1', { within: [2, 1, 99, 99] })).toEqual(['B3', 'C3'])
    expect(at(b, '1', { within: [4, 1, 9, 9] })).toEqual([])
  })

  it('公式找的是結果，要找公式本身另外說；套了格式的兩種寫法都找得到。帶 * 的不是打的內容，換不掉', () => {
    const b = book()
    const [sheet] = b.sheets
    b.load(sheet, [{ A: 1234, B: '=A1*2', C: '=A1&"=A1"' }], 26)
    expect(at(b, '2468')).toEqual(['B1*'])
    expect(at(b, 'A1')).toEqual(['C1*'])
    // 公式本身有的算打的內容，結果裡也有也只算一格
    expect(at(b, 'A1', { formulas: true })).toEqual(['B1', 'C1'])
    expect(at(b, '2468', { formulas: true })).toEqual(['B1*'])

    expect(at(b, '1,234')).toEqual([])
    b.put(sheet, 1, 1, { raw: 1234, style: { numFmt: '#,##0' } })
    expect([at(b, '1,234'), at(b, '1234')]).toEqual([['A1*'], ['A1', 'C1*']])
    // 只有格式、沒有內容的不算
    b.put(sheet, 2, 1, { style: { numFmt: '0.00' } })
    expect(at(b, '0', { within: [2, 1, 2, 1] })).toEqual([])
  })

  it('不算公式時，= 開頭的就是打的內容', () => {
    const b = book(false)
    b.load(b.sheets[0], [{ A: '=B1' }], 26)
    expect(at(b, 'B1')).toEqual(['A1'])
  })

  it('內容改了重找；沒改的不用', () => {
    const b = book()
    const [sheet] = b.sheets
    b.load(sheet, [{ A: 'LOT' }, { A: '=A1' }], 26)
    const finder = textFinder('LOT')!
    let times = 0
    const found = computed(() => (times++, b.search(sheet, finder, false).length))
    expect([found.value, found.value, times]).toEqual([2, 2, 1])
    write(b, sheet, [1, 1], '批')
    expect([found.value, times]).toEqual([0, 2])
    b.undo()
    expect(found.value).toBe(2)
  })

  it('last 是最近做的那一步：做了別的事、復原之後就不是同一個', () => {
    const b = book()
    const [sheet] = b.sheets
    expect(b.last.value).toBeUndefined()
    write(b, sheet, [1, 1], '甲')
    const first = b.last.value
    write(b, sheet, [1, 1], '乙')
    expect(b.last.value).not.toBe(first)
    b.undo()
    expect(b.last.value).toBe(first)
    b.undo()
    expect(b.last.value).toBeUndefined()
  })
})

describe('每一欄最寬的幾格', () => {
  const meter = (text: string, bold?: boolean) => textWidth(text, 14) * (bold ? 1.07 : 1)
  const texts = (b: Book, c: number) => (b.widest(b.sheets[0], meter).get(c) ?? []).map(({ text }) => text)

  it('留三個，粗體比較寬；顯示的是格式化過的樣子', () => {
    const b = book()
    const [sheet] = b.sheets
    b.load(sheet, ['aa', 'aaaa', 'a', 'aaa', 'aaaa'].map((A, i) => ({ A, B: 10 ** i })), 26)
    expect(texts(b, 1)).toEqual(['aaaa', 'aaaa', 'aaa'])
    b.put(sheet, 4, 1, { raw: 'bbbb', style: { bold: true } })
    expect(b.widest(sheet, meter).get(1)![0]).toEqual({ text: 'bbbb', bold: true })
    b.put(sheet, 1, 2, { raw: 1, style: { numFmt: '#,##0.00' } })
    b.put(sheet, 5, 2, { raw: 10000, style: { numFmt: '#,##0.00' } })
    expect(texts(b, 2)[0]).toBe('10,000.00')
    expect(texts(b, 9)).toEqual([])
  })

  it('改了內容、復原、公式的結果變了：都是新的', () => {
    const b = book()
    const [sheet] = b.sheets
    b.load(sheet, [{ A: '短', B: '=A1&"！"' }], 26)
    expect(texts(b, 2)).toEqual(['短！'])
    write(b, sheet, [1, 1], '很長的內容')
    expect([texts(b, 1), texts(b, 2)]).toEqual([['很長的內容'], ['很長的內容！']])
    b.undo()
    expect([texts(b, 1), texts(b, 2)]).toEqual([['短'], ['短！']])
  })

  it('調過寬度的欄不看內容；改回照內容，馬上又有', () => {
    const b = book()
    const [sheet] = b.sheets
    b.load(sheet, [{ A: '甲', B: '乙' }], 26)
    expect([texts(b, 1), texts(b, 2)]).toEqual([['甲'], ['乙']])
    sheet.colWidths = { 1: 60 }
    expect([texts(b, 1), texts(b, 2)]).toEqual([[], ['乙']])
    write(b, sheet, [1, 1], '比較長的')
    sheet.colWidths = {}
    expect(texts(b, 1)).toEqual(['比較長的'])
  })

  it('跨欄合併的不算在第一欄；放不下的說是第幾列，放得下的不用', () => {
    const b = book()
    const [sheet] = b.sheets
    b.load(sheet, [{ A: '產線每日不良品統計與處置狀況一覽' }, { A: '短' }, { A: '小計' }], 26)
    sheet.merges = { A1: { r: 1, c: 1, rows: 1, cols: 2 }, A3: { r: 3, c: 1, rows: 1, cols: 2 } }
    expect(texts(b, 1)).toEqual(['短'])
    expect(b.wideTitles(sheet, meter)).toEqual([1])
    sheet.colWidths = { 1: 300 }
    expect(b.wideTitles(sheet, meter)).toEqual([])
  })

  it('字型晚到，量起來不一樣寬了：重新挑過', () => {
    const b = book()
    const [sheet] = b.sheets
    b.load(sheet, ['LOT-1111', 'LOT-0000', 'LOT-111'].map((A) => ({ A })), 26)
    expect(texts(b, 1)).toEqual(['LOT-1111', 'LOT-0000', 'LOT-111'])
    // 「1」比較窄的字型
    const narrow = (text: string) => [...text].reduce((sum, char) => sum + (char === '1' ? 5 : 9), 0)
    expect(b.widest(sheet, narrow).get(1)!.map(({ text }) => text)).toEqual(['LOT-0000', 'LOT-1111', 'LOT-111'])
  })
})

describe('一格', () => {
  it('withRaw：換內容，格式留著', () => {
    const cell = { raw: 1, style: { bold: true } }
    expect(withRaw(cell, 2)).toEqual({ raw: 2, style: { bold: true } })
    expect(withRaw(cell, '')).toEqual({ style: { bold: true } })
    expect(withRaw({ raw: 1 }, '')).toBeUndefined()
    expect(withRaw(undefined, 0)).toEqual({ raw: 0 })
  })

  it('withoutStyle：拿掉格式，內容留著；空的不留下一格', () => {
    expect(withoutStyle({ raw: 0, style: { bold: true } })).toEqual({ raw: 0 })
    expect(withoutStyle({ style: { bold: true } })).toBeUndefined()
    expect(withoutStyle(undefined)).toBeUndefined()
  })

  it('movedBy：公式的相對參照跟著平移；沒有移動、不是公式的是同一個', () => {
    const formula = { raw: '=A1+$B$2', style: { italic: true } }
    expect(movedBy(formula, 1, 2)).toEqual({ raw: '=C2+$B$2', style: { italic: true } })
    expect(movedBy(formula, 0, 0)).toBe(formula)
    const text = { raw: 'A1' }
    expect(movedBy(text, 3, 3)).toBe(text)
    expect(movedBy(undefined, 1, 1)).toBeUndefined()
  })
})
