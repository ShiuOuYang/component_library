import { computed, reactive, shallowReactive, shallowRef, toRaw } from 'vue'
import { cellRef, colIndex, colName, type CellRange } from '../formula/cellRef'
import { createResults, evaluateCell, type FormulaSheet } from '../formula/formulaEngine'
import { shiftFormula, type StructuralChange } from '../formula/refRewrite'
import { adjustOtherSheetFormulas, applyStructuralChange, countAfter, removeSheetFormulas, renameSheetFormulas, type MergeRange } from '../sheetOps'
import { asNumber, formatValue, impliedFormat, isErrorValue, type CellAlign } from '../values'
import { pickWidest, WIDEST, type TextMeter, type WideText } from '../../shared/useTextMeter'
import { COL_WIDTH } from './grid'
import type { Found, TextFinder } from './find'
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

type Layout = Omit<SheetData, 'name' | 'cells'>

/** 一張工作表改之前的樣子 */
interface Before {
  sheet: SheetData
  layout: Layout
  /** 改到的格子，改之前是什麼 */
  cells: Map<string, CellData | undefined>
  /** 整張換掉的（插入一列）：換掉之前那一份 */
  all?: Cells
}

/** 一步。第一個是動作所在的工作表，後面是一起改到的：別張表裡指向它的公式 */
type Step = Before[]

/** 最多復原幾步 */
const STEPS = 100
/** 格子裡的字左右留白加格線多寬（px） */
const CELL_GAP = 13

const rawCells = (sheet: SheetData): Cells => toRaw(sheet.cells)

function set(cells: Cells, key: string, cell: CellData | undefined): void {
  if (cell) cells[key] = cell
  else delete cells[key]
}

const isFilled = (value: unknown): boolean => value !== '' && value !== null && value !== undefined

function layoutOf(sheet: SheetData): Layout {
  const { colWidths, rowHeights, merges, freezeRows, freezeCols, rows, cols } = toRaw(sheet)
  return { colWidths, rowHeights, merges, freezeRows, freezeCols, rows, cols }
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
function hides({ r, c, rows, cols }: MergeRange, cells: Cells): boolean {
  for (let i = r; i < r + rows; i++) for (let j = c; j < c + cols; j++) if ((i > r || j > c) && cells[cellRef(i, j)]) return true
  return false
}

/** 換掉內容，格式留著；沒有內容也沒有格式就不用留 */
export function withRaw(cell: CellData | undefined, raw: string | number): CellData | undefined {
  if (raw !== '') return { ...cell, raw }
  return cell?.style && { style: cell.style }
}

/** 拿掉格式，內容留著 */
export const withoutStyle = (cell: CellData | undefined): CellData | undefined => (isFilled(cell?.raw) ? { raw: cell!.raw } : undefined)

/** 同一格搬到 dr 列、dc 欄之外：公式的相對參照跟著平移 */
export function movedBy(cell: CellData | undefined, dr: number, dc: number): CellData | undefined {
  const raw = cell?.raw
  if (typeof raw !== 'string' || !raw.startsWith('=') || (!dr && !dc)) return cell
  return { ...cell, raw: '=' + shiftFormula(raw.slice(1), dr, dc) }
}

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

  function valueIn(sheet: SheetData, cell: CellData | undefined, r: number, c: number): string | number {
    const raw = cell?.raw ?? ''
    if (typeof raw !== 'string' || !raw.startsWith('=') || !formulas()) return raw
    return evaluateCell(plainOf(sheet), r, c, { resolveSheet, results: results.value }) ?? raw
  }
  /** 一格的值：公式是算出來的結果，寫錯的公式照原樣 */
  const valueOf = (sheet: SheetData, r: number, c: number): string | number => valueIn(sheet, sheet.cells[cellRef(r, c)], r, c)

  function textIn(sheet: SheetData, cell: CellData | undefined, r: number, c: number): string | number {
    const value = valueIn(sheet, cell, r, c)
    // 沒有指定格式、公式又是日期函式（=TODAY()）時，自動用日期格式顯示
    return value === '' ? '' : formatValue(value, cell?.style?.numFmt || impliedFormat(cell?.raw ?? ''))
  }
  /** 一格顯示的文字。數字格式對「手打的數字」與「公式算出的數字」一視同仁（見 values.ts） */
  const textOf = (sheet: SheetData, r: number, c: number): string | number => textIn(sheet, sheet.cells[cellRef(r, c)], r, c)

  // ===== 改內容 =====

  const done = shallowRef<Step[]>([])
  const undone = shallowRef<Step[]>([])
  /** 正在做的這一步 */
  let open: Step = []

  /** 開始一個可以復原的動作；others 是也會改到的工作表 */
  function begin(sheet: SheetData, others: SheetData[] = []): void {
    open = [sheet, ...others].map((s) => ({ sheet: s, layout: layoutOf(s), cells: new Map() }))
    done.value = [...done.value, open].slice(-STEPS)
    undone.value = []
  }

  /** 換掉一格；沒給就是清空 */
  function put(sheet: SheetData, r: number, c: number, cell?: CellData): void {
    const key = cellRef(r, c)
    const was = rawCells(sheet)[key]
    if (was === cell) return
    const before = open.find((one) => one.sheet === sheet)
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
    const before = open.find((one) => one.sheet === sheet)
    if (before) before.all ??= was
    sheet.cells = shallowReactive(cells)
    known.delete(sheet)
    touch()
  }

  /** 插入、刪除列欄：別張表裡指向這張表的公式也跟著動 */
  function restructure(sheet: SheetData, change: StructuralChange): void {
    const changedSheet = sheet.name
    // 先算好，才知道復原要一併記住哪幾張
    const others = sheets
      .filter((other) => other !== sheet)
      .map((other) => ({ other, cells: adjustOtherSheetFormulas(rawCells(other), change, { changedSheet, formulaSheet: other.name }) }))
      .filter(({ other, cells }) => cells !== rawCells(other))
    begin(sheet, others.map(({ other }) => other))
    for (const { other, cells } of others) replace(other, cells)
    const { cells, ...layout } = applyStructuralChange({ cells: rawCells(sheet), ...layoutOf(sheet) }, change, { changedSheet, formulaSheet: changedSheet })
    replace(sheet, cells)
    const size = change.axis === 'row' ? 'rows' : 'cols'
    Object.assign(sheet, layout, { [size]: countAfter(sheet[size], change) })
  }

  // ===== 復原 =====

  /** 換回改之前的樣子，傳回再換回來要用的 */
  function swap(step: Step): Step {
    const back = step.map(({ sheet, layout, cells, all }) => {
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
    open = []
    touch()
    return back
  }

  /** 拿走最後一步 */
  function take(from: typeof done): Step | undefined {
    const step = from.value[from.value.length - 1]
    if (step) from.value = from.value.slice(0, -1)
    return step
  }
  function move(from: typeof done, to: typeof done): SheetData | undefined {
    const step = take(from)
    if (!step) return undefined
    to.value = [...to.value, swap(step)]
    return step[0].sheet
  }
  /** 復原一步，傳回改到的工作表；沒有可以復原的是 undefined */
  const undo = (): SheetData | undefined => move(done, undone)
  const redo = (): SheetData | undefined => move(undone, done)

  /** 剛開始的那一步不算：恢復原狀，也不能重做 */
  function cancel(): void {
    const step = take(done)
    if (step) swap(step)
  }

  // ===== 整張工作表 =====

  /** 每一張表的公式都改寫一次。復原紀錄裡的也要，復原之後參照的名稱才對得上 */
  function rewrite(change: (cells: Cells) => Cells): void {
    open = []
    for (const sheet of sheets) replace(sheet, change(rawCells(sheet)))
    for (const before of [...done.value, ...undone.value].flat()) {
      if (before.all) before.all = change(before.all)
      before.cells.forEach((cell, key) => cell && before.cells.set(key, change({ [key]: cell })[key]))
    }
    // 內容都沒變，名稱換了，結果也可能不一樣
    touch()
  }

  /** 改名：所有 =舊名!A1 跟著改成 =新名!A1。不能復原，跟 Excel 一樣 */
  function rename(sheet: SheetData, name: string): void {
    const was = sheet.name
    if (was === name) return
    sheet.name = name
    rewrite((cells) => renameSheetFormulas(cells, was, name))
  }

  function add(name: string): void {
    sheets.push(newSheet(name))
    touch()
  }

  /** 複製一張，放在它後面 */
  function duplicate(sheet: SheetData, name: string): void {
    sheets.splice(sheets.indexOf(sheet) + 1, 0, { ...toRaw(sheet), name, cells: shallowReactive({ ...rawCells(sheet) }) })
    touch()
  }

  /** 換到第 to 張的位置。公式認的是名稱，不用改 */
  function reorder(sheet: SheetData, to: number): void {
    sheets.splice(to, 0, ...sheets.splice(sheets.indexOf(sheet), 1))
  }

  /** 刪除：指向它的參照變成 #REF!；它的復原紀錄丟掉，不然會寫進別張表 */
  function remove(sheet: SheetData): void {
    sheets.splice(sheets.indexOf(sheet), 1)
    const without = (steps: Step[]) => steps.filter(([main]) => main.sheet !== sheet).map((step) => step.filter((before) => before.sheet !== sheet))
    done.value = without(done.value)
    undone.value = without(undone.value)
    rewrite((cells) => removeSheetFormulas(cells, sheet.name))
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
        const formula = typed.startsWith('=') && formulas()
        if ((!formula || inFormulas) && finder.has(typed)) out.push({ r, c, typed: true })
        // ✅ 沒有公式、沒有格式的，畫面上就是打的內容，不用再比一次
        else if ((formula || cell.style?.numFmt) && finder.has(String(textIn(sheet, cell, r, c)))) out.push({ r, c, typed: false })
      }
    }
    return out
  }

  // ===== 加總、平均 =====

  /** 加總的時候看到的：數字（打的 5 是，公式算出來的文字 "5" 不是）、'error'（錯誤值、寫錯的公式），其他的是 null */
  function addendIn(cell: CellData | undefined, value: string | number): number | 'error' | null {
    const said = typeof value === 'string' && formulas() && String(cell?.raw).startsWith('=')
    if (isErrorValue(value) || (said && value === cell?.raw)) return 'error'
    return said ? null : asNumber(value)
  }
  const addendOf = (sheet: SheetData, r: number, c: number) => addendIn(sheet.cells[cellRef(r, c)], valueOf(sheet, r, c))

  /** 選到的那幾格加起來多少、平均多少。跟 =SUM(範圍) 看的一樣 */
  function summarize(sheet: SheetData, { rs, re, cs, ce }: CellRange): Summary {
    version()
    // ✅ 拖曳時每多選一格就重算：不經過 Vue，沒有內容的格子只查一次有沒有
    const cells = rawCells(sheet)
    const formats = new Set<string>()
    let [count, numbers, errors, sum] = [0, 0, 0, 0]
    let [min, max] = [Infinity, -Infinity]
    for (let r = rs; r <= Math.min(re, sheet.rows); r++) {
      for (let c = cs; c <= Math.min(ce, sheet.cols); c++) {
        const cell = cells[cellRef(r, c)]
        if (!isFilled(cell?.raw)) continue
        const n = addendIn(cell, valueIn(sheet, cell, r, c))
        count++
        if (n === 'error') errors++
        if (typeof n !== 'number') continue
        numbers++
        sum += n
        min = Math.min(min, n)
        max = Math.max(max, n)
        formats.add(cell.style?.numFmt || impliedFormat(cell.raw) || '')
      }
    }
    const [numFmt = ''] = formats.size === 1 ? formats : []
    return { count, numbers, errors, sum, min, max, numFmt }
  }

  // ===== v-model =====

  /** 換成新的資料，以前的不能復原。傳回認不得的鍵 */
  function load(sheet: SheetData, data: readonly Record<string, unknown>[], cols: number): string[] {
    const { cells, strange, ...size } = cellsFrom(data, cols)
    open = []
    done.value = []
    undone.value = []
    replace(sheet, cells)
    Object.assign(sheet, size, { merges: Object.fromEntries(Object.entries(sheet.merges).filter(([, merge]) => !hides(merge, cells))) })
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
    rowsOf,
    load,
    begin,
    put,
    restructure,
    undo,
    redo,
    cancel,
    rename,
    add,
    duplicate,
    reorder,
    remove,
    widest,
    wideTitles,
    search,
    addendOf,
    summarize,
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
