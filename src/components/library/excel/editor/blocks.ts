import { cellRef, hasCell, overlaps, type CellPos, type CellRange } from '../formula/cellRef'
import { adjustFormulaForChange, adjustIndex, adjustRange, moveInFormula, type Move, type StructuralChange } from '../formula/refRewrite'
import { rewriteFormulas, type MergeRange } from '../sheetOps'
import { hides, isFilled, movedBy, rawCells, withFormat, withFormula, withRaw, type CellData, type SheetData, type useSheets } from './sheets'

/**
 * Excel 編輯器的複製、剪下、貼上：一塊格子，連格式、合併、整欄的寬度一起。
 *
 * 剪下的貼上是搬過去（Excel 也是）：貼上之前原本的還在；搬走的公式不變，指向它們的公式跟著過去。
 *
 * ⚠️ 原本剪下就清掉，貼上當成複製：B1 的 =A1*2 剪下貼到 C5 變成 =B5*2，指向 B1 的公式還指著空的 B1，算出來是 0。
 *    合併的也沒有管：貼到合併的格子上，第二個數字在它底下，畫面上看不到，加總卻算進去
 */

/** 複製、剪下的一塊 */
export interface Block {
  /** 從哪裡來的。整欄的 re、整列的 ce 是 Infinity：之後多了幾列也算 */
  sheet: SheetData
  range: CellRange
  cells: (CellData | undefined)[][]
  /** 算好的結果，沒有公式，給「只貼上值」用：複製之後別格改了也不影響 */
  values: CellData[][]
  /** 裡面合併的 */
  merges: MergeRange[]
  /** 整欄的：每一欄多寬。沒有調過的是 undefined */
  widths?: (number | undefined)[]
  /** 整列的：每一列多高 */
  heights?: (number | undefined)[]
}

const areaOf = ({ r, c, rows, cols }: MergeRange): CellRange => ({ rs: r, re: r + rows - 1, cs: c, ce: c + cols - 1 })
/** 整個都在 area 裡面 */
const isWithin = ({ rs, re, cs, ce }: CellRange, area: CellRange): boolean => hasCell(area, { r: rs, c: cs }) && hasCell(area, { r: re, c: ce })
const byKey = (merges: MergeRange[]): SheetData['merges'] => Object.fromEntries(merges.map((merge) => [cellRef(merge.r, merge.c), merge]))

/** 選了 size 列：剛好是好幾份（一份 one 列）的鋪滿，不然只有一份（Excel 也是） */
const tiled = (size: number, one: number): number => (size % one ? one : size)

/** 整欄、整列貼上的，寬度、高度跟著 */
function resized(own: Readonly<Record<number, number>>, first: number, last: number, sizes: (number | undefined)[]): Record<number, number> {
  const next = { ...own }
  for (let i = first; i <= last; i++) {
    const size = sizes[(i - first) % sizes.length]
    if (size) next[i] = size
    else delete next[i]
  }
  return next
}

/**
 * @param book 工作表
 * @param sizeOf 一張工作表總共幾列、幾欄
 */
export function useBlocks(book: ReturnType<typeof useSheets>, sizeOf: (sheet: SheetData) => { rows: number; cols: number }) {
  const { put, adjust } = book
  const each = ({ rs, re, cs, ce }: CellRange, run: (r: number, c: number) => void) => {
    for (let r = rs; r <= re; r++) for (let c = cs; c <= ce; c++) run(r, c)
  }

  /** 那一塊現在的樣子 */
  function copy(sheet: SheetData, { rs, re, cs, ce }: CellRange): Block {
    const { rows, cols } = sizeOf(sheet)
    const area = { rs, re: Math.min(re, rows), cs, ce: Math.min(ce, cols) }
    const range = { rs, re: rs === 1 && re >= rows ? Infinity : re, cs, ce: cs === 1 && ce >= cols ? Infinity : ce }
    const down = Array.from({ length: area.re - rs + 1 }, (_, i) => rs + i)
    const across = Array.from({ length: area.ce - cs + 1 }, (_, i) => cs + i)
    const cells = rawCells(sheet)
    return {
      sheet,
      range,
      cells: down.map((r) => across.map((c) => cells[cellRef(r, c)])),
      values: down.map((r) => across.map((c) => book.resultOf(sheet, r, c))),
      merges: Object.values(sheet.merges).filter((merge) => isWithin(areaOf(merge), area)),
      widths: range.re === Infinity ? across.map((c) => sheet.colWidths[c]) : undefined,
      heights: range.ce === Infinity ? down.map((r) => sheet.rowHeights[r]) : undefined,
    }
  }

  /**
   * 放一塊，格式、合併都跟它一樣。
   *
   * @param to 放在哪裡，可以是好幾份的大小
   * @param cellAt 第 i 列第 j 欄的那一格，放到 (r, c) 是什麼
   */
  function place({ range, cells, merges, widths, heights }: Block, sheet: SheetData, to: CellRange, cellAt: (i: number, j: number, r: number, c: number) => CellData | undefined): void {
    const [rows, cols] = [cells.length, cells[0].length]
    // 一格貼到好幾格：裡面合併的照樣合併，蓋住的不用放
    const single = rows * cols === 1
    const hidden = single ? coveredIn(sheet, to) : new Set()
    each(to, (r, c) => {
      if (!hidden.has(cellRef(r, c))) put(sheet, r, c, cellAt((r - to.rs) % rows, (c - to.cs) % cols, r, c))
    })
    const own = Object.values(sheet.merges)
    const kept = own.filter((merge) => single || !overlaps(areaOf(merge), to))
    const added: MergeRange[] = []
    for (let r = to.rs; r <= to.re; r += rows) {
      for (let c = to.cs; c <= to.ce; c += cols) added.push(...merges.map((merge) => ({ ...merge, r: merge.r - range.rs + r, c: merge.c - range.cs + c })))
    }
    if (added.length || kept.length < own.length) adjust(sheet, { merges: byKey([...kept, ...added]) })
    if (widths) adjust(sheet, { colWidths: resized(sheet.colWidths, to.cs, to.ce, widths) })
    if (heights) adjust(sheet, { rowHeights: resized(sheet.rowHeights, to.rs, to.re, heights) })
  }

  /** 合併範圍蓋住的格子，在 area 裡的 */
  function coveredIn(sheet: SheetData, area: CellRange): Set<string> {
    const out = new Set<string>()
    for (const merge of Object.values(sheet.merges)) {
      if (overlaps(areaOf(merge), area)) each(areaOf(merge), (r, c) => (r > merge.r || c > merge.c) && out.add(cellRef(r, c)))
    }
    return out
  }

  /**
   * 只放內容，格式、合併照原本的。內容要放到合併範圍蓋住的格子裡時拆開，才看得到。
   *
   * @param valueAt 放什麼；undefined 是不動，空字串是清空
   * @param keep 蓋住的不放，不用拆開
   */
  function fill(sheet: SheetData, to: CellRange, valueAt: (r: number, c: number) => CellData | undefined, keep = false): void {
    const own = Object.values(sheet.merges)
    const kept = own.filter((merge) => keep || !overlaps(areaOf(merge), to) || !hides(merge, (r, c) => hasCell(to, { r, c }) && isFilled(valueAt(r, c)?.raw)))
    if (kept.length < own.length) adjust(sheet, { merges: byKey(kept) })
    const hidden = coveredIn(sheet, to)
    each(to, (r, c) => {
      const value = valueAt(r, c)
      if (value && !hidden.has(cellRef(r, c))) put(sheet, r, c, withFormat(withRaw(rawCells(sheet)[cellRef(r, c)], value.raw!), value.style?.numFmt))
    })
  }

  /**
   * 貼上複製的，傳回貼到哪裡。比表格大的照樣全部貼上：列、欄跟著變多
   *
   * @param area 選了哪裡
   * @param only 只貼上值：公式換成算好的結果，格式照貼到的那一格
   */
  function paste(block: Block, sheet: SheetData, area: CellRange, only = false): CellRange {
    const { range, cells, values } = block
    const [rows, cols] = [cells.length, cells[0].length]
    const { rs, cs } = area
    const to = { rs, re: rs - 1 + tiled(area.re - rs + 1, rows), cs, ce: cs - 1 + tiled(area.ce - cs + 1, cols) }
    book.begin(sheet)
    if (only) fill(sheet, to, (r, c) => values[(r - rs) % rows][(c - cs) % cols], rows * cols === 1)
    else place(block, sheet, to, (i, j, r, c) => movedBy(cells[i][j], r - range.rs - i, c - range.cs - j))
    return to
  }

  /** 貼上文字，一列一列的。空白的格子清空，格式留著（Excel 貼上純文字也是） */
  function pasteText(rows: string[][], sheet: SheetData, { r, c }: CellPos): CellRange {
    const cols = rows.reduce((most, row) => Math.max(most, row.length), 1)
    const to = { rs: r, re: r + rows.length - 1, cs: c, ce: c + cols - 1 }
    book.begin(sheet)
    fill(sheet, to, (i, j) => {
      const raw = rows[i - r][j - c]
      return raw === undefined ? undefined : { raw }
    })
    return to
  }

  /** 剪下的搬到 at：原本的地方空出來，每一張表裡指向它們的公式跟著過去 */
  function carry(from: SheetData, source: CellRange, to: SheetData, at: CellPos, only = false): CellRange {
    const block = copy(from, source)
    const { range, cells, values, merges } = block
    const [rows, cols] = [cells.length, cells[0].length]
    const area = { rs: range.rs, re: range.rs + rows - 1, cs: range.cs, ce: range.cs + cols - 1 }
    const target = { rs: at.r, re: at.r + rows - 1, cs: at.c, ce: at.c + cols - 1 }
    const move: Move = {
      from: from.name,
      to: to.name,
      range,
      dr: at.r - range.rs,
      dc: at.c - range.cs,
      free: (gap) => isFree(from, gap, area),
    }
    book.rewrite((all, sheet) => rewriteFormulas(all, (formula) => moveInFormula(formula, move, sheet.name)))
    // 先空出來再放：兩塊可能疊到
    each(area, (r, c) => put(from, r, c))
    if (merges.length) adjust(from, { merges: byKey(Object.values(from.merges).filter((merge) => !isWithin(areaOf(merge), area))) })
    if (only) fill(to, target, (r, c) => values[r - at.r][c - at.c])
    else place(block, to, target, (i, j) => withFormula(cells[i][j], (formula) => moveInFormula(formula, move, from.name, to.name)))
    return target
  }

  /** 這一塊裡沒有內容；except 裡的不算 */
  function isFree(sheet: SheetData, { rs, re, cs, ce }: CellRange, except: CellRange): boolean {
    const cells = rawCells(sheet)
    for (let r = rs; r <= Math.min(re, sheet.rows); r++) {
      for (let c = cs; c <= Math.min(ce, sheet.cols); c++) if (!hasCell(except, { r, c }) && isFilled(cells[cellRef(r, c)]?.raw)) return false
    }
    return true
  }

  /**
   * 貼上剪下的，傳回搬到哪裡。
   *
   * @param source 現在在哪裡（剪下之後可能插入過幾列）
   * @param only 只搬內容：公式換成算好的結果，格式照貼到的那一格
   */
  function move(from: SheetData, source: CellRange, to: SheetData, at: CellPos, only = false): CellRange {
    book.begin(to).moved = true
    return carry(from, source, to, at, only)
  }

  /**
   * 整列、整欄的插進來，原本的往下、往右推（Excel「插入複製的儲存格」「插入剪下的儲存格」）。
   *
   * @param source 剪下的現在在哪裡：插進來之後，原本的那幾列刪掉。複製的是 null
   * @param at 插在第幾列上面、第幾欄左邊
   * @returns to 是插到第幾列（欄），block 是插入之後接著貼上要用的
   */
  function insert(block: Block, source: CellRange | null, sheet: SheetData, at: number): { to: number; block: Block } {
    const axis = block.range.ce === Infinity ? 'row' : 'col'
    const [first, last, start] = axis === 'row' ? (['rs', 're', 'r'] as const) : (['cs', 'ce', 'c'] as const)
    const { range } = source ? { range: source } : block
    const count = range[last] - range[first] + 1
    const change: StructuralChange = { axis, at, count }
    const corner = { r: 1, c: 1, [start]: at }
    const here = block.sheet === sheet
    const step = book.begin(sheet)
    book.reshape(sheet, change)

    if (source) {
      step.moved = true
      const now = here ? adjustRange(source, change)! : source
      carry(block.sheet, now, sheet, corner)
      book.reshape(block.sheet, { axis, at: now[first], count: -count })
      return { to: here && now[first] < at ? at - count : at, block }
    }

    // 複製的那幾格也跟著往下推了，裡面的公式也是
    const scope = { changedSheet: sheet.name, formulaSheet: block.sheet.name }
    const cells = block.cells.map((row) => row.map((cell) => withFormula(cell, (formula) => adjustFormulaForChange(formula, change, scope))))
    const now = here ? { ...range, [first]: adjustIndex(range[first], change)!, [last]: adjustIndex(range[last], change)! } : range
    const next = { ...block, cells, range: now }
    const [rows, cols] = [cells.length, cells[0].length]
    place(next, sheet, { rs: corner.r, re: corner.r + rows - 1, cs: corner.c, ce: corner.c + cols - 1 }, (i, j, r, c) => movedBy(cells[i][j], r - now.rs - i, c - now.cs - j))
    return { to: at, block: next }
  }

  return { copy, paste, pasteText, move, insert }
}
