import { describe, expect, it } from 'vitest'
import { computed, watchEffect } from 'vue'
import { useBlocks } from '@/components/library/excel/editor/blocks'
import { cellsFrom, movedBy, useSheets, withFormat, withoutStyle, withRaw, type CellData, type SheetData } from '@/components/library/excel/editor/sheets'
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

  let named = 0
  /** 隨便做一件事，都算一步 */
  function act(b: Book, pick: (max: number) => number) {
    const sheet = b.sheets[pick(b.sheets.length)]
    if (pick(5) === 0) {
      const count = b.sheets.length
      const name = `工作表${++named}`
      const whole = [
        () => b.rename(sheet, name),
        () => b.reorder(sheet, pick(count)),
        () => (count < 6 ? b.add(name, sheet) : b.remove(sheet)),
        () => (count < 6 ? b.duplicate(sheet, name) : b.remove(sheet)),
        () => (count > 1 ? b.remove(sheet) : b.add(name, sheet)),
      ][pick(5)]
      return void whole()
    }
    const at = (): [number, number] => [1 + pick(8), 1 + pick(5)]
    if (pick(4) === 0) {
      const { copy, paste, pasteText, move, insert } = useBlocks(b, ({ rows, cols }) => ({ rows: Math.max(rows, 8), cols: Math.max(cols, 5) }))
      const area = ([rs, cs]: [number, number]) => ({ rs, re: rs + pick(3), cs, ce: cs + pick(3) })
      const other = b.sheets[pick(b.sheets.length)]
      const [r, c] = at()
      const row = { rs: r, re: r + pick(2), cs: 1, ce: Infinity }
      const block = copy(sheet, pick(2) ? row : area(at()))
      return void [
        () => paste(block, other, area(at()), !pick(2)),
        () => pasteText([['1', '', '=A1'], ['x']], sheet, { r, c }),
        () => move(sheet, block.range, other, { r, c: block.range.ce === Infinity ? 1 : c }, !pick(3)),
        () => insert(copy(sheet, row), null, other, 1 + pick(8)),
        // 插在自己中間、緊接著自己的，畫面上按不到
        () => insert(copy(sheet, row), row, other, other === sheet && pick(2) ? Math.max(1, r - 2) : row.re + 3),
      ][pick(5)]()
    }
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

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('隨便改九十步（工作表也會新增、改名、換位置、刪掉）：一步一步復原、重做，每一步都跟當時一模一樣（%i）', (seed) => {
    const pick = random(seed)
    const b = book()
    const seen = [snapshot(b)]
    for (let i = 0; i < 90; i++) {
      if (i < 2) b.add(['Data', '備註'][i], b.sheets[0])
      else act(b, pick)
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
    b.add('Sheet2', b.sheets[0])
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
    b.add('Report', b.sheets[0])
    const [data, report] = b.sheets
    write(b, data, [3, 1], 9)
    write(b, data, [1, 2], '=A3')
    write(b, report, [1, 1], '=Sheet1!A3*2')
    b.restructure(data, { axis: 'row', at: 2, count: 2 })
    expect(raws(data)).toEqual({ A5: 9, B1: '=A5' })
    expect(raws(report)).toEqual({ A1: '=Sheet1!A5*2' })
    expect(b.valueOf(report, 1, 1)).toBe(18)
    expect([data.rows, data.cols]).toEqual([5, 2])
    b.undo()
    expect(raws(report)).toEqual({ A1: '=Sheet1!A3*2' })
    expect(data.rows).toBe(3)
  })

  it('同一步也改到別張表的欄寬、合併：一起復原、重做', () => {
    const b = book()
    b.add('Data', b.sheets[0])
    const [first, second] = b.sheets
    b.begin(first)
    b.adjust(second, { colWidths: { 1: 200 } })
    b.undo()
    expect(second.colWidths).toEqual({})
    b.redo()
    expect(second.colWidths).toEqual({ 1: 200 })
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

describe('整張工作表：都算一步，可以復原', () => {
  function linked() {
    const b = book()
    const data = b.add('Data', b.sheets[0])
    const [report] = b.sheets
    write(b, data, [1, 1], 5)
    write(b, report, [1, 1], '=Data!A1+1')
    write(b, report, [1, 1], '=Data!A1+2')
    b.restructure(report, { axis: 'row', at: 1, count: 1 })
    return { b, report, data }
  }
  const names = (b: Book) => b.sheets.map((sheet) => sheet.name)

  it('改名：公式跟著改；復原時名稱、公式一起回來', () => {
    const { b, report, data } = linked()
    b.rename(data, '原料')
    expect([data.name, raws(report)]).toEqual(['原料', { A2: '=原料!A1+2' }])
    expect(b.undo()).toBe(data)
    expect([data.name, raws(report), b.valueOf(report, 2, 1)]).toEqual(['Data', { A2: '=Data!A1+2' }, 7])
    // 名稱一樣的不算改：還可以重做
    b.rename(data, 'Data')
    expect(b.redo()).toBe(data)
    expect([data.name, raws(report), b.valueOf(report, 2, 1)]).toEqual(['原料', { A2: '=原料!A1+2' }, 7])
    // 改名之前的也復原得到
    b.undo()
    b.undo()
    expect(raws(report)).toEqual({ A1: '=Data!A1+2' })
    b.undo()
    expect(raws(report)).toEqual({ A1: '=Data!A1+1' })
  })

  it('改名：自己指向自己的公式也一起', () => {
    const { b, data } = linked()
    write(b, data, [2, 1], '=Data!A1*2')
    b.rename(data, '原料')
    expect(raws(data)).toEqual({ A1: 5, A2: '=原料!A1*2' })
    b.undo()
    expect(raws(data)).toEqual({ A1: 5, A2: '=Data!A1*2' })
  })

  it('刪除：指向它的是 #REF!，傳回旁邊那一張；復原是同一張放回原位，它之前做的也還能復原', () => {
    const { b, report, data } = linked()
    const last = b.add('備註', report)
    write(b, data, [2, 1], 6)
    expect(b.remove(data)).toBe(last)
    expect([names(b), raws(report)]).toEqual([['Sheet1', '備註'], { A2: '=#REF!+2' }])
    expect(b.undo()).toBe(data)
    expect([names(b), raws(data), raws(report), b.valueOf(report, 2, 1)]).toEqual([['Sheet1', 'Data', '備註'], { A1: 5, A2: 6 }, { A2: '=Data!A1+2' }, 7])
    expect(b.redo()).toBe(last)
    expect([names(b), raws(report)]).toEqual([['Sheet1', '備註'], { A2: '=#REF!+2' }])
    b.undo()
    expect(b.undo()).toBe(data)
    expect(raws(data)).toEqual({ A1: 5 })
    // 最後一張刪掉的：旁邊是前一張
    expect(b.remove(last)).toBe(data)
  })

  it('新增：放在最後面；復原回到原本那張，重做又是同一張', () => {
    const { b, data } = linked()
    const added = b.add('備註', data)
    expect(names(b)).toEqual(['Sheet1', 'Data', '備註'])
    write(b, added, [1, 1], '寫了字')
    b.undo()
    expect(b.undo()).toBe(data)
    expect(names(b)).toEqual(['Sheet1', 'Data'])
    expect(b.redo()).toBe(added)
    b.redo()
    expect([names(b), raws(added)]).toEqual([['Sheet1', 'Data', '備註'], { A1: '寫了字' }])
  })

  it('複製：放在它後面，本來找不到的工作表就找得到了；改複製出來的，原本那張不動', () => {
    const { b, report, data } = linked()
    const shown = computed(() => b.valueOf(data, 1, 2))
    write(b, data, [1, 2], "='Sheet1 (2)'!A2")
    expect(shown.value).toBe('#REF!')
    const copy = b.duplicate(report, 'Sheet1 (2)')
    expect([names(b), shown.value]).toEqual([['Sheet1', 'Sheet1 (2)', 'Data'], 7])
    write(b, copy, [2, 1], 3)
    copy.colWidths = { 1: 200 }
    expect([raws(report), report.colWidths, shown.value]).toEqual([{ A2: '=Data!A1+2' }, {}, 3])
    b.undo()
    expect(b.undo()).toBe(report)
    expect([names(b), shown.value]).toEqual([['Sheet1', 'Data'], '#REF!'])
    expect(b.redo()).toBe(copy)
    expect(shown.value).toBe(7)
  })

  it('換位置：還是同一張；復原回到原本的位置', () => {
    const { b, data } = linked()
    b.reorder(data, 0)
    expect(names(b)).toEqual(['Data', 'Sheet1'])
    write(b, data, [1, 1], 10)
    expect(b.undo()).toBe(data)
    expect(b.undo()).toBe(data)
    expect(names(b)).toEqual(['Sheet1', 'Data'])
    expect(b.redo()).toBe(data)
    expect(names(b)).toEqual(['Data', 'Sheet1'])
  })

  it('新增、改名之後，本來找不到的工作表就找得到了', () => {
    const b = book()
    const [sheet] = b.sheets
    write(b, sheet, [1, 1], '=Stock!A1')
    const shown = computed(() => b.valueOf(sheet, 1, 1))
    expect(shown.value).toBe('#REF!')
    b.add('Stock', sheet)
    expect(shown.value).toBe(0)
    b.rename(b.sheets[1], 'Other')
    write(b, sheet, [1, 1], '=Stock!A1')
    expect(shown.value).toBe('#REF!')
    b.rename(b.sheets[1], 'Stock')
    expect(shown.value).toBe(0)
  })
})

describe('剪下的那一塊現在在哪裡', () => {
  const BLOCK = { rs: 3, re: 4, cs: 2, ce: 3 }
  /** 剪下 B3:C4，做了一些事 */
  function cut() {
    const b = book()
    b.add('Sheet2', b.sheets[0])
    const [sheet, other] = b.sheets
    write(b, sheet, [3, 2], '=Sheet2!A1')
    const since = b.last.value
    return { b, sheet, other, where: () => b.follow(sheet, BLOCK, since) }
  }

  it('改別的地方、別張表的還在原本的地方；裡面改過就不算了，復原了又算', () => {
    const { b, sheet, other, where } = cut()
    expect(where()).toEqual(BLOCK)
    write(b, sheet, [5, 2], 'x')
    write(b, other, [3, 2], 'x')
    b.rename(other, 'Data')
    expect([where(), sheet.cells.B3.raw]).toEqual([BLOCK, '=Data!A1'])
    write(b, sheet, [4, 3], 'x')
    expect(where()).toBeNull()
    b.undo()
    expect(where()).toEqual(BLOCK)
    b.redo()
    expect(where()).toBeNull()
  })

  it('插入、刪除列欄的跟著移動；別張表的不影響；整塊刪掉就沒有了', () => {
    const { b, sheet, other, where } = cut()
    b.restructure(sheet, { axis: 'row', at: 1, count: 2 })
    b.restructure(sheet, { axis: 'col', at: 2, count: 1 })
    b.restructure(other, { axis: 'row', at: 1, count: 5 })
    expect([where(), sheet.cells.C5.raw]).toEqual([{ rs: 5, re: 6, cs: 3, ce: 4 }, '=Sheet2!A6'])
    // 移動之後的那幾格改過，也是裡面
    write(b, sheet, [6, 4], 'x')
    expect(where()).toBeNull()
    b.undo()
    b.restructure(sheet, { axis: 'row', at: 4, count: -3 })
    expect(where()).toBeNull()
    b.undo()
    b.undo()
    b.undo()
    b.undo()
    expect(where()).toEqual(BLOCK)
  })

  it('貼上過了就不算，沒有動到那幾格的也是；復原之後又可以貼，重做又不行', () => {
    const { b, sheet, where } = cut()
    b.begin(sheet).moved = true
    expect(where()).toBeNull()
    b.undo()
    expect(where()).toEqual(BLOCK)
    b.redo()
    expect(where()).toBeNull()
  })

  it('剪下之前沒有做過別的；換過新的資料、做了一百步以上就找不到了', () => {
    const b = book()
    const [sheet] = b.sheets
    expect(b.follow(sheet, BLOCK, undefined)).toEqual(BLOCK)
    write(b, sheet, [1, 1], 0)
    const since = b.last.value
    expect([b.follow(sheet, BLOCK, undefined), b.follow(sheet, BLOCK, since)]).toEqual([BLOCK, BLOCK])
    for (let i = 1; i < 100; i++) write(b, sheet, [1, 1], i)
    expect([b.follow(sheet, BLOCK, undefined), b.follow(sheet, BLOCK, since)]).toEqual([null, BLOCK])
    write(b, sheet, [1, 1], 100)
    expect(b.follow(sheet, BLOCK, since)).toBeNull()
    const last = b.last.value
    b.load(sheet, [], 5)
    expect(b.follow(sheet, BLOCK, last)).toBeNull()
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

  /** 只貼上值 */
  it('結果不帶公式：算出來的日期連格式一起，不然貼過去是 46061；其他的格式留給貼過去的那一格', () => {
    const b = book()
    const [sheet] = b.sheets
    const result = (raw: string | number, numFmt?: string) => {
      b.put(sheet, 9, 9, { raw, ...(numFmt && { style: { numFmt } }) })
      return b.resultOf(sheet, 9, 9)
    }
    b.put(sheet, 1, 1, { raw: '2026/2/1' })
    b.put(sheet, 1, 2, { raw: '1,234' })
    expect([result('=A1+7'), result('=A1+7', 'm/d'), result(46054, 'yyyy/m/d')]).toEqual([
      { raw: 46061, style: { numFmt: 'yyyy/m/d' } },
      { raw: 46061, style: { numFmt: 'm/d' } },
      { raw: 46054, style: { numFmt: 'yyyy/m/d' } },
    ])
    // 打的照打的，看得懂
    expect([result('=A1'), result('2026/2/1', 'm/d'), result('=B1')]).toEqual([{ raw: '2026/2/1' }, { raw: '2026/2/1' }, { raw: '1,234' }])
    expect([result('=B1*2', '0.00'), result('=A1+7', '0'), result('=1+')]).toEqual([{ raw: 2468 }, { raw: 46061 }, { raw: '=1+' }])
  })

  /** 錯誤值跳過的話，少加了也看不出來 */
  it('要不要加總：數字、時間、算出來的日期、錯誤值要；文字、手打的日期（標題）不要', () => {
    const b = book()
    const [sheet] = b.sheets
    const added = (raw: string | number) => {
      b.put(sheet, 9, 9, { raw })
      return b.isAddend(sheet, 9, 9)
    }
    expect([5, '1,234', '8:30', '=DATE(2026,2,1)', '=1/0', '#N/A', '=1+'].map(added)).toEqual(Array(7).fill(true))
    expect(['甲', '', 'TRUE', '="5"', '2026/2/1', '123456789012345678'].map(added)).toEqual(Array(6).fill(false))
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

  it('排序要看的：內容、公式的值、粗體或有底色、合併、凍結；不算公式時，= 開頭的只是字', () => {
    const b = book()
    const [sheet] = b.sheets
    b.load(sheet, [{ A: '品名', B: '數量' }, { A: 'a', B: 3 }, { A: 'b', B: '=B2*2' }], 8)
    b.put(sheet, 1, 1, { raw: '品名', style: { bold: true } })
    b.put(sheet, 1, 2, { raw: '數量', style: { bg: '#eee' } })
    b.put(sheet, 4, 1, { style: { italic: true } })
    Object.assign(sheet, { merges: { A2: { r: 2, c: 1, rows: 2, cols: 1 } }, freezeRows: 1 })
    const look = b.lookOf(sheet)
    expect(look).toMatchObject({ merges: [{ r: 2, c: 1, rows: 2, cols: 1 }], rows: 3, cols: 2, frozen: 1 })
    expect([look.filled(1, 1), look.filled(4, 1), look.filled(0, 0)]).toEqual([true, false, false])
    expect([look.value(2, 2), look.value(3, 2), look.value(4, 1)]).toEqual([3, 6, ''])
    expect([look.formula(3, 2), look.formula(2, 2), look.formula(4, 1)]).toEqual(['=B2*2', '', ''])
    expect([look.marked(1, 1), look.marked(1, 2), look.marked(2, 1), look.marked(4, 1)]).toEqual([true, true, false, false])

    const plain = book(false)
    plain.load(plain.sheets[0], [{ A: '=B2*2' }], 8)
    expect([plain.lookOf(plain.sheets[0]).formula(1, 1), plain.lookOf(plain.sheets[0]).value(1, 1)]).toEqual(['', '=B2*2'])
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

  it('withFormat：沒有設過數字格式的才套，別的格式留著；沒有給、空的格子是同一個', () => {
    const plain = Object.freeze({ raw: 1, style: { bold: true } })
    expect(withFormat(plain, '0.00')).toEqual({ raw: 1, style: { bold: true, numFmt: '0.00' } })
    const own = { raw: 1, style: { numFmt: '0%' } }
    expect(withFormat(own, '0.00')).toBe(own)
    expect([withFormat(plain), withFormat(plain, ''), withFormat(undefined, '0.00')]).toEqual([plain, plain, undefined])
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
