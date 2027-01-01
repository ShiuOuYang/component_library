import { computed, reactive, shallowReactive, shallowRef, toRaw } from 'vue'
import { cellRef, colIndex, colName, hasCell, parseRef, type CellRange } from '../formula/cellRef'
import { createResults, evaluateCell, typedResult, type CellResult, type FormulaSheet } from '../formula/formulaEngine'
import { adjustRange, shiftFormula, type StructuralChange } from '../formula/refRewrite'
import { adjustOtherSheetFormulas, applyStructuralChange, countAfter, removeSheetFormulas, renameSheetFormulas, type MergeRange } from '../sheetOps'
import { dateKind, isDateFormat } from '../formula/dates'
import { plainLook } from '../formula/numberFormat'
import { formatValue, generalAlign, isErrorValue, resultText, type CellAlign } from '../values'
import { pickWidest, WIDEST, type TextMeter, type WideText } from '../../shared/useTextMeter'
import { CELL_GAP, COL_WIDTH } from './grid'
import type { Found, TextFinder } from './find'
import type { SortLook } from './sorting'
import type { Summary } from './summary'

/**
 * Excel 編輯器的工作表：每一格的內容、公式的值、復原。
 *
 * 一格改了就換一個新的物件，原本那個不動。所以復原只要記「換掉之前是哪一個」，畫面也只重畫換掉的那一列。
 *
 * ⚠️ 原本每改一格就把整張表複製一份留著復原，再把每一格都走一遍看有沒有變：
 *    兩千列九欄，按一次 Enter 要等四分之一秒。
 */

export interface CellStyle {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  color?: string
  bg?: string
  align?: CellAlign
  numFmt?: string
}

/** 一格。要改就換一個新的 */
export interface CellData {
  /** 原始輸入（可能為公式 `=SUM(...)`） */
  readonly raw?: string | number
  /** 儲存格樣式 */
  readonly style?: Readonly<CellStyle>
}

export type Cells = Record<string, CellData>

/** 內容用 `put`、`replace` 改，復原才記得住；其他的也是整個換掉，不就地改 */
export interface SheetData {
  name: string
  /** 以 "A1" 為鍵的儲存格 */
  cells: Readonly<Cells>
  /** 欄寬（index -> px） */
  colWidths: Readonly<Record<number, number>>
  /** 列高（rowIndex -> px） */
  rowHeights: Readonly<Record<number, number>>
  /** 合併範圍：左上角鍵 -> { r, c, rows, cols } */
  merges: Readonly<Record<string, MergeRange>>
  /** 凍結列數 / 欄數 */
  freezeRows: number
  freezeCols: number
  /** 內容放到第幾列、第幾欄。清掉也不變少：正在看的那幾列不會突然不見 */
  rows: number
  cols: number
}

/** 內容以外的 */
type Layout = Omit<SheetData, 'cells'>

/** 一張工作表改之前的樣子 */
interface Before {
  sheet: SheetData
  layout: Layout
  /** 改到的格子，改之前是什麼 */
  cells: Map<string, CellData | undefined>
  /** 整張換掉的（插入一列）：換掉之前那一份 */
  all?: Cells
}

/** 一步 */
interface Step {
  /** 復原之後要看哪一張：動作所在的那一張 */
  from: SheetData
  /** 重做之後要看哪一張：新增、複製的是新的那一張，刪除的是它旁邊那一張 */
  to: SheetData
  /** 動作所在的工作表，和一起改到的：別張表裡指向它的公式 */
  before: Before[]
  /** 新增、刪除、換位置的：原本有哪幾張 */
  sheets?: SheetData[]
  /** 插入、刪除了哪幾列（欄） */
  change?: StructuralChange
  /** 剪下的貼上了 */
  moved?: boolean
}

/** 最多復原幾步 */
const STEPS = 100

export const rawCells = (sheet: SheetData): Cells => toRaw(sheet.cells)

function set(cells: Cells, key: string, cell: CellData | undefined): void {
  if (cell) cells[key] = cell
  else delete cells[key]
}

export const isFilled = (value: unknown): boolean => value !== '' && value !== null && value !== undefined

function layoutOf(sheet: SheetData): Layout {
  const { name, colWidths, rowHeights, merges, freezeRows, freezeCols, rows, cols } = toRaw(sheet)
  return { name, colWidths, rowHeights, merges, freezeRows, freezeCols, rows, cols }
}

const newSheet = (name: string): SheetData => ({
  name,
  cells: shallowReactive<Cells>({}),
  colWidths: {},
  rowHeights: {},
  merges: {},
  freezeRows: 0,
  freezeCols: 0,
  rows: 0,
  cols: 0,
})

/** 合併範圍蓋住的格子裡有內容：畫面上看不到，加總、匯出卻算進去 */
export function hides({ r, c, rows, cols }: MergeRange, filled: (r: number, c: number) => boolean): boolean {
  for (let i = r; i < r + rows; i++) for (let j = c; j < c + cols; j++) if ((i > r || j > c) && filled(i, j)) return true
  return false
}

/** 換掉內容，格式留著；沒有內容也沒有格式就不用留 */
export function withRaw(cell: CellData | undefined, raw: string | number): CellData | undefined {
  if (raw !== '') return { ...cell, raw }
  return cell?.style && { style: cell.style }
}

/** 拿掉格式，內容留著 */
export const withoutStyle = (cell: CellData | undefined): CellData | undefined => (isFilled(cell?.raw) ? { raw: cell!.raw } : undefined)

/** 沒有指定數字格式的，照 numFmt */
export const withFormat = (cell: CellData | undefined, numFmt = ''): CellData | undefined =>
  cell && numFmt && !cell.style?.numFmt ? { ...cell, style: { ...cell.style, numFmt } } : cell

/** 公式改寫過；不是公式、沒有變的是同一個 */
export function withFormula(cell: CellData | undefined, change: (formula: string) => string): CellData | undefined {
  const raw = cell?.raw
  if (typeof raw !== 'string' || !raw.startsWith('=')) return cell
  const next = '=' + change(raw.slice(1))
  return next === raw ? cell : { ...cell, raw: next }
}

/** 同一格搬到 dr 列、dc 欄之外：公式的相對參照跟著平移 */
export const movedBy = (cell: CellData | undefined, dr: number, dc: number): CellData | undefined => withFormula(cell, (formula) => shiftFormula(formula, dr, dc))

/**
 * @param first 第一張工作表的名稱
 * @param formulas 要不要算公式；不算的話照原樣顯示
 */
export function useSheets(first: string, formulas: () => boolean) {
  const sheets = reactive<SheetData[]>([newSheet(first)])

  // ===== 內容變了 =====

  const changes = shallowRef(0)
  let seen = false
  /** 內容變了幾次。讀過的 computed、畫面，任何一格變了就重算 */
  function version(): number {
    seen = true
    return changes.value
  }
  /** ✅ 上次通知之後沒有人讀過，就不用再通知：清掉一整欄是改兩千次，不是重算兩千次 */
  function touch(): void {
    if (!seen) return
    seen = false
    changes.value++
  }

  // ===== 公式的值 =====

  /** 內容沒變時，每一格公式只算一次 */
  const results = computed(() => {
    version()
    return createResults()
  })

  /** 給公式看的那一份：不經過 Vue，一條公式就可能讀上千格 */
  const plain = new WeakMap<SheetData, FormulaSheet>()
  function plainOf(sheet: SheetData): FormulaSheet {
    let view = plain.get(sheet)
    if (!view) {
      view = {
        get cells() {
          return rawCells(sheet)
        },
      }
      plain.set(sheet, view)
    }
    return view
  }
  /** 跨工作表參照（Sheet2!A1）：工作表名稱不分大小寫，與 Excel 相同 */
  function resolveSheet(name: string): FormulaSheet | undefined {
    const found = sheets.find((s) => s.name.toLowerCase() === name.toLowerCase())
    return found && plainOf(found)
  }

  const isFormula = (raw: unknown): boolean => typeof raw === 'string' && raw.startsWith('=') && formulas()
  /** 公式算出來的；寫錯的是 null */
  const computedIn = (sheet: SheetData, r: number, c: number): CellResult | null => evaluateCell(plainOf(sheet), r, c, { resolveSheet, results: results.value })
  /** 一格的結果，連是多少一起。寫錯的公式照原樣，不是數字 */
  function resultIn(sheet: SheetData, cell: CellData | undefined, r: number, c: number): CellResult {
    if (!isFormula(cell?.raw)) return typedResult(cell)
    return computedIn(sheet, r, c) ?? { value: cell!.raw!, number: null, format: '' }
  }

  function valueIn(sheet: SheetData, cell: CellData | undefined, r: number, c: number): string | number {
    const raw = cell?.raw ?? ''
    return isFormula(raw) ? (computedIn(sheet, r, c)?.value ?? raw) : raw
  }
  /** 一格的值：公式是算出來的結果，寫錯的公式照原樣 */
  const valueOf = (sheet: SheetData, r: number, c: number): string | number => valueIn(sheet, sheet.cells[cellRef(r, c)], r, c)

  function textIn(sheet: SheetData, cell: CellData | undefined, r: number, c: number): string | number {
    const raw = cell?.raw ?? ''
    return isFormula(raw) ? resultText(resultIn(sheet, cell, r, c)) : formatValue(raw, cell?.style?.numFmt)
  }
  /** 一格顯示的文字。數字格式對「手打的數字」與「公式算出的數字」一視同仁（見 values.ts） */
  const textOf = (sheet: SheetData, r: number, c: number): string | number => textIn(sheet, sheet.cells[cellRef(r, c)], r, c)

  /** 沒有指定對齊的靠哪一邊：打的 5 是數字，公式算出來的文字 "5" 不是 */
  function alignOf(sheet: SheetData, r: number, c: number): CellAlign {
    const { value, number } = resultIn(sheet, sheet.cells[cellRef(r, c)], r, c)
    return generalAlign(value, number)
  }

  /** 一格的結果，沒有公式。日期算出來是一個數字（46386），連日期的格式一起，放到沒有格式的格子才看得懂 */
  function resultOf(sheet: SheetData, r: number, c: number): CellData {
    const { value: raw, format: numFmt } = resultIn(sheet, rawCells(sheet)[cellRef(r, c)], r, c)
    return typeof raw === 'number' && isDateFormat(numFmt) ? { raw, style: { numFmt } } : { raw }
  }

  // ===== 改內容 =====

  const done = shallowRef<Step[]>([])
  const undone = shallowRef<Step[]>([])
  /** 正在做的這一步改到的工作表；不用記的時候是 null */
  let open: Before[] | null = null

  /** 這一步改之前的樣子。第一次改到這一張表的時候記下來，沒有改到的不用記 */
  function beforeOf(sheet: SheetData): Before | undefined {
    const known = open?.find((one) => one.sheet === sheet)
    if (known || !open) return known
    const before: Before = { sheet, layout: layoutOf(sheet), cells: new Map() }
    open.push(before)
    return before
  }

  /** 開始一個可以復原的動作 */
  function begin(sheet: SheetData): Step {
    open = []
    beforeOf(sheet)
    const step: Step = { from: sheet, to: sheet, before: open }
    done.value = [...done.value, step].slice(-STEPS)
    undone.value = []
    return step
  }

  /** 換掉一格；沒給就是清空 */
  function put(sheet: SheetData, r: number, c: number, cell?: CellData): void {
    const key = cellRef(r, c)
    const was = rawCells(sheet)[key]
    if (was === cell) return
    const before = beforeOf(sheet)
    if (before && !before.all && !before.cells.has(key)) before.cells.set(key, was)
    set(sheet.cells as Cells, key, cell)
    known.get(sheet)?.texts.delete(c)
    // 只有格式的不算：選一整欄設粗體，不會每設一次就多一列
    if (isFilled(cell?.raw)) {
      sheet.rows = Math.max(sheet.rows, r)
      sheet.cols = Math.max(sheet.cols, c)
    }
    touch()
  }

  /** 整張換掉 */
  function replace(sheet: SheetData, cells: Cells): void {
    const was = rawCells(sheet)
    if (was === cells) return
    const before = beforeOf(sheet)
    if (before) before.all ??= was
    sheet.cells = shallowReactive(cells)
    known.delete(sheet)
    touch()
  }

  /** 換掉內容以外的：合併、欄寬、列高 */
  function adjust(sheet: SheetData, layout: Partial<Layout>): void {
    beforeOf(sheet)
    Object.assign(sheet, layout)
  }

  /** 每一張表的公式都改寫一次，except 那一張除外 */
  function rewrite(change: (cells: Cells, sheet: SheetData) => Cells, except?: SheetData): void {
    for (const sheet of sheets) if (sheet !== except) replace(sheet, change(rawCells(sheet), sheet))
  }

  /** 插入、刪除列欄，算一步 */
  function restructure(sheet: SheetData, change: StructuralChange): void {
    begin(sheet).change = change
    reshape(sheet, change)
  }

  /** 插入、刪除列欄：別張表裡指向這張表的公式也跟著動 */
  function reshape(sheet: SheetData, change: StructuralChange): void {
    const changedSheet = sheet.name
    rewrite((cells, other) => adjustOtherSheetFormulas(cells, change, { changedSheet, formulaSheet: other.name }), sheet)
    const { cells, ...layout } = applyStructuralChange({ cells: rawCells(sheet), ...layoutOf(sheet) }, change, { changedSheet, formulaSheet: changedSheet })
    replace(sheet, cells)
    const size = change.axis === 'row' ? 'rows' : 'cols'
    Object.assign(sheet, layout, { [size]: countAfter(sheet[size], change) })
  }

  // ===== 復原 =====

  /** 換回改之前的樣子，傳回再換回來要用的 */
  function swap(step: Step): Step {
    const before = step.before.map(({ sheet, layout, cells, all }) => {
      const now: Before = { sheet, layout: layoutOf(sheet), cells: new Map() }
      if (all) {
        now.all = rawCells(sheet)
        cells.forEach((cell, key) => set(all, key, cell))
        sheet.cells = shallowReactive(all)
      } else {
        cells.forEach((cell, key) => {
          now.cells.set(key, rawCells(sheet)[key])
          set(sheet.cells as Cells, key, cell)
        })
      }
      Object.assign(sheet, layout)
      known.delete(sheet)
      return now
    })
    const back: Step = { ...step, before }
    if (step.sheets) arrange(back, step.sheets)
    open = null
    touch()
    return back
  }

  /** 換成這幾張工作表，記下原本有哪幾張 */
  function arrange(step: Step, list: SheetData[]): void {
    step.sheets = [...sheets]
    sheets.splice(0, sheets.length, ...list)
  }

  /** 拿走最後一步 */
  function take(from: typeof done): Step | undefined {
    const step = from.value[from.value.length - 1]
    if (step) from.value = from.value.slice(0, -1)
    return step
  }
  function move(from: typeof done, to: typeof done): Step | undefined {
    const step = take(from)
    if (step) to.value = [...to.value, swap(step)]
    return step
  }
  /** 復原一步，傳回接著要看的工作表；沒有可以復原的是 undefined */
  const undo = (): SheetData | undefined => move(done, undone)?.from
  const redo = (): SheetData | undefined => move(undone, done)?.to

  /** 剛開始的那一步不算：恢復原狀，也不能重做 */
  function cancel(): void {
    const step = take(done)
    if (step) swap(step)
  }

  /**
   * 剪下的那一塊現在在哪裡：之後插入、刪除列欄的跟著移動，復原了就回到原本的地方。
   * 貼上過了、裡面又改過了、整塊刪掉了的是 null
   *
   * @param since 剪下的時候做到哪一步
   */
  function follow(sheet: SheetData, range: CellRange, since: Step | undefined): CellRange | null {
    const at = since ? done.value.indexOf(since) : -1
    // 那一步不在了：換過新的資料，或之後做了太多步
    if (since ? at < 0 : done.value.length === STEPS) return null
    let now: CellRange | null = range
    for (const { from, before, change, moved } of done.value.slice(at + 1)) {
      if (moved || !now) return null
      const { cells } = before.find((one) => one.sheet === sheet) ?? {}
      if (change && from === sheet) now = adjustRange(now, change)
      else if (cells && [...cells.keys()].some((key) => hasCell(now!, parseRef(key)))) return null
    }
    return now
  }

  // ===== 整張工作表 =====

  // 🔧 都算一步，可以復原：原本按錯一下就整張不見，救不回來

  /** 改名：所有 =舊名!A1 跟著改成 =新名!A1 */
  function rename(sheet: SheetData, name: string): void {
    const was = sheet.name
    if (was === name) return
    begin(sheet)
    rewrite((cells) => renameSheetFormulas(cells, was, name))
    sheet.name = name
    // 內容都沒變，名稱換了，結果也可能不一樣
    touch()
  }

  /** 在最後面加一張，傳回新的那一張。at 是復原之後要看的 */
  function add(name: string, at: SheetData): SheetData {
    return insert(begin(at), sheets.length, newSheet(name))
  }

  /** 複製一張，放在它後面，傳回複製出來的 */
  function duplicate(sheet: SheetData, name: string): SheetData {
    return insert(begin(sheet), sheets.indexOf(sheet) + 1, { ...toRaw(sheet), name, cells: shallowReactive({ ...rawCells(sheet) }) })
  }

  function insert(step: Step, at: number, sheet: SheetData): SheetData {
    arrange(step, [...sheets.slice(0, at), sheet, ...sheets.slice(at)])
    step.to = sheets[at]
    touch()
    return step.to
  }

  /** 換到第 to 張的位置。公式認的是名稱，不用改 */
  function reorder(sheet: SheetData, to: number): void {
    const rest = sheets.filter((other) => other !== sheet)
    arrange(begin(sheet), [...rest.slice(0, to), sheet, ...rest.slice(to)])
  }

  /** 刪除：指向它的參照變成 #REF!。傳回旁邊那一張 */
  function remove(sheet: SheetData): SheetData {
    const at = sheets.indexOf(sheet)
    const step = begin(sheet)
    rewrite((cells) => removeSheetFormulas(cells, sheet.name), sheet)
    arrange(step, sheets.filter((other) => other !== sheet))
    return (step.to = sheets[Math.min(at, sheets.length - 1)])
  }

  // ===== 每一欄要多寬 =====

  /** 每一欄最寬的幾格；有內容改過的欄會拿掉，合併、字型變了就全部重算 */
  const known = new WeakMap<SheetData, { merges: SheetData['merges']; meter: TextMeter; texts: Map<number, WideText[]> }>()

  function widestIn(sheet: SheetData, c: number, meter: TextMeter): { texts: WideText[]; fixed: boolean } {
    // ✅ 這裡會走過每一格：不經過 Vue，不然每一格都要記一筆「誰用到它」
    const { rows, merges } = toRaw(sheet)
    const cells = rawCells(sheet)
    const best = pickWidest(meter)
    let fixed = true
    for (let r = 1; r <= rows; r++) {
      const cell = cells[cellRef(r, c)]
      if (!isFilled(cell?.raw) || merges[cellRef(r, c)]?.cols > 1) continue
      // 公式的結果跟著別格變：不能記著
      if (typeof cell.raw === 'string' && cell.raw.startsWith('=')) fixed = false
      best.see(String(textIn(sheet, cell, r, c)), !!cell.style?.bold)
    }
    return { texts: best.texts(), fixed }
  }

  /** 每一欄最寬的幾格。調過寬度的欄不看內容，沒有 */
  function widest(sheet: SheetData, meter: TextMeter): Map<number, WideText[]> {
    version()
    const { merges, cols, colWidths } = sheet
    const last = known.get(sheet)
    const kept = last?.merges === merges && last.meter === meter ? last : { merges, meter, texts: new Map<number, WideText[]>() }
    known.set(sheet, kept)
    const out = new Map([...kept.texts].filter(([c]) => !colWidths[c]))
    for (let c = 1; c <= cols; c++) {
      if (out.has(c) || colWidths[c]) continue
      const { texts, fixed } = widestIn(sheet, c, meter)
      out.set(c, texts)
      if (fixed) kept.texts.set(c, texts)
    }
    return out
  }

  /** 跨欄合併、字比那幾欄寬的，超出最多的幾格在第幾列：撐開的是好幾欄，算不到某一欄頭上 */
  function wideTitles(sheet: SheetData, meter: TextMeter): number[] {
    version()
    return Object.values(sheet.merges)
      .filter((m) => m.cols > 1)
      .map((m) => {
        let room = 0
        for (let c = m.c; c < m.c + m.cols; c++) room += sheet.colWidths[c] ?? COL_WIDTH
        const { style } = sheet.cells[cellRef(m.r, m.c)] ?? {}
        return { r: m.r, over: meter(String(textOf(sheet, m.r, m.c)), !!style?.bold) + CELL_GAP - room }
      })
      .filter(({ over }) => over > 0)
      .sort((a, b) => b.over - a.over)
      .slice(0, WIDEST)
      .map(({ r }) => r)
  }

  // ===== 尋找 =====

  /** 找得到的每一格，從左到右、從上到下。看的是打的內容和畫面上的樣子：1234 套了千分位，打 1234、1,234 都找得到 */
  function search(sheet: SheetData, finder: TextFinder, inFormulas: boolean, within: CellRange = { rs: 1, re: Infinity, cs: 1, ce: Infinity }): Found[] {
    version()
    const cells = rawCells(sheet)
    const [re, ce] = [Math.min(within.re, sheet.rows), Math.min(within.ce, sheet.cols)]
    const out: Found[] = []
    for (let r = within.rs; r <= re; r++) {
      for (let c = within.cs; c <= ce; c++) {
        const cell = cells[cellRef(r, c)]
        if (!isFilled(cell?.raw)) continue
        const typed = String(cell.raw)
        const formula = isFormula(typed)
        if ((!formula || inFormulas) && finder.has(typed)) out.push({ r, c, typed: true })
        // ✅ 沒有公式、沒有格式的，畫面上就是打的內容，不用再比一次
        else if ((formula || cell.style?.numFmt) && finder.has(String(textIn(sheet, cell, r, c)))) out.push({ r, c, typed: false })
      }
    }
    return out
  }

  // ===== 加總、平均 =====

  /** 加總的時候是什麼：數字、手打的日期（第一列的日期是標題，不加進去）、錯誤值和寫錯的公式，其他的是 null */
  function addendIn(cell: CellData | undefined, { value, number, format }: CellResult): 'number' | 'day' | 'error' | null {
    if (isErrorValue(value) || (value === cell?.raw && isFormula(value))) return 'error'
    if (number === null) return null
    return typeof value === 'string' && dateKind(format) === 'day' ? 'day' : 'number'
  }
  /** 這一格要不要加總 */
  function isAddend(sheet: SheetData, r: number, c: number): boolean {
    const cell = sheet.cells[cellRef(r, c)]
    return ['number', 'error'].includes(addendIn(cell, resultIn(sheet, cell, r, c)) ?? '')
  }

  /** 選到的那幾格加起來多少、平均多少。跟 =SUM(範圍) 看的一樣 */
  function summarize(sheet: SheetData, { rs, re, cs, ce }: CellRange): Summary {
    version()
    // ✅ 拖曳時每多選一格就重算：不經過 Vue，沒有內容的格子只查一次有沒有
    const cells = rawCells(sheet)
    const figures: CellResult[] = []
    const typedDays: CellResult[] = []
    let [count, errors] = [0, 0]
    for (let r = rs; r <= Math.min(re, sheet.rows); r++) {
      for (let c = cs; c <= Math.min(ce, sheet.cols); c++) {
        const cell = cells[cellRef(r, c)]
        if (!isFilled(cell?.raw)) continue
        const result = resultIn(sheet, cell, r, c)
        const kind = addendIn(cell, result)
        count++
        if (kind === 'error') errors++
        else if (kind === 'day') typedDays.push(result)
        else if (kind === 'number') figures.push(result)
      }
    }
    // 手打的日期跟數字混在一起時不算；全部都是日期的才算，有些是公式算出來的也一樣
    const counted = figures.every(({ format }) => dateKind(format) === 'day') ? [...figures, ...typedDays] : figures
    const total = { sum: 0, min: Infinity, max: -Infinity, formats: new Set<string>() }
    for (const { number, format } of counted) {
      const n = number!
      total.sum += n
      total.min = Math.min(total.min, n)
      total.max = Math.max(total.max, n)
      total.formats.add(format || plainLook(n))
    }
    return { count, errors, numbers: counted.length, ...total }
  }

  // ===== 排序 =====

  /** 排序的時候要看的。✅ 不經過 Vue：要判斷哪裡是標題、合計，每一格會看好幾次 */
  function lookOf(sheet: SheetData): SortLook {
    const cells = rawCells(sheet)
    const { rows, cols, merges, freezeRows } = toRaw(sheet)
    return {
      filled: (r, c) => isFilled(cells[cellRef(r, c)]?.raw),
      value: (r, c) => valueIn(sheet, cells[cellRef(r, c)], r, c),
      formula(r, c) {
        const raw = String(cells[cellRef(r, c)]?.raw ?? '')
        return raw.startsWith('=') && formulas() ? raw : ''
      },
      marked(r, c) {
        const { bold, bg } = cells[cellRef(r, c)]?.style ?? {}
        return !!(bold || bg)
      },
      merges: Object.values(merges),
      rows,
      cols,
      frozen: freezeRows,
    }
  }

  // ===== v-model =====

  /** 換成新的資料，以前的不能復原。傳回認不得的鍵 */
  function load(sheet: SheetData, data: readonly Record<string, unknown>[], cols: number): string[] {
    const { cells, strange, ...size } = cellsFrom(data, cols)
    open = null
    done.value = []
    undone.value = []
    replace(sheet, cells)
    const filled = (r: number, c: number) => !!cells[cellRef(r, c)]
    Object.assign(sheet, size, { merges: Object.fromEntries(Object.entries(sheet.merges).filter(([, merge]) => !hides(merge, filled))) })
    return strange
  }

  /** 工作表的值：rows[i] 是第 i+1 列，欄名當鍵；最後一列有內容的下面不算 */
  function rowsOf(sheet: SheetData): Record<string, unknown>[] {
    const cells = rawCells(sheet)
    const rows: Record<string, unknown>[] = []
    let last = 0
    for (let r = 1; r <= sheet.rows; r++) {
      const row: Record<string, unknown> = {}
      for (let c = 1; c <= sheet.cols; c++) {
        const cell = cells[cellRef(r, c)]
        const value = cell && valueIn(sheet, cell, r, c)
        if (!isFilled(value)) continue
        row[colName(c)] = value
        last = r
      }
      rows.push(row)
    }
    return rows.slice(0, last)
  }

  return {
    sheets,
    valueOf,
    textOf,
    alignOf,
    resultOf,
    rowsOf,
    load,
    begin,
    put,
    adjust,
    rewrite,
    reshape,
    restructure,
    undo,
    redo,
    cancel,
    follow,
    rename,
    add,
    duplicate,
    reorder,
    remove,
    widest,
    wideTitles,
    search,
    isAddend,
    summarize,
    lookOf,
    /** 最近做的那一步 */
    last: computed(() => done.value[done.value.length - 1]),
    canUndo: computed(() => done.value.length > 0),
    canRedo: computed(() => undone.value.length > 0),
  }
}

/**
 * v-model 的資料 → 儲存格。
 *
 * 鍵是欄名（A、B、AA）。大寫一到兩個字母的一定算；其他的（a、abc）在畫面上看得到的 `cols` 欄以內才算。
 * 混著別的鍵（lot、qty）時多半是還沒轉換的資料，ID、SN 也不當成第 238 欄、第 508 欄。
 */
export function cellsFrom(data: readonly Record<string, unknown>[], cols: number): { cells: Cells; rows: number; cols: number; strange: string[] } {
  const columns = new Map<string, number>()
  for (const row of data) for (const key in row) columns.set(key, 0)
  const near = (key: string) => (/^[A-Za-z]{1,3}$/.test(key) && colIndex(key) <= cols ? colIndex(key) : 0)
  const strange = [...columns.keys()].filter((key) => !/^[A-Z]{1,2}$/.test(key) && !near(key))
  columns.forEach((_, key) => columns.set(key, strange.length ? near(key) : colIndex(key)))

  const cells: Cells = {}
  let rows = 0
  let most = 0
  data.forEach((row, i) => {
    for (const key in row) {
      const c = columns.get(key)!
      const value = row[key]
      if (!c || !isFilled(value)) continue
      cells[cellRef(i + 1, c)] = { raw: typeof value === 'number' ? value : String(value) }
      rows = i + 1
      most = Math.max(most, c)
    }
  })
  return { cells, rows, cols: most, strange }
}
