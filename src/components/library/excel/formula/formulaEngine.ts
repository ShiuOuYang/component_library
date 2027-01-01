/**
 * 試算表公式引擎
 *
 * 解析（parser.ts）→ 語法樹 → 這裡求值；函式在 functions.ts。
 * 值的型別與轉換規則在 value.ts。
 *
 * 純函式：吃工作表資料，不碰 DOM 也不碰 Vue，因此可以單獨測試。
 */
import { cellRef, colIndex, type CellPos } from './cellRef'
import { FormulaSyntaxError, parseFormula, type Node, type RefEnd } from './parser'
import {
  BLANK,
  FormulaError,
  cleanNumber,
  compareValues,
  err,
  isError,
  literalValue,
  Looked,
  MAX_TEXT,
  numberIn,
  toNumber,
  toScalar,
  toText,
  type RangeValue,
  type Scalar,
  type Value,
} from './value'
import { FUNCTIONS, type FunctionContext } from './functions'

/** 引擎需要的工作表最小形狀（以 "A1" 為鍵） */
export interface FormulaSheet {
  cells: Record<string, FormulaCell | undefined>
}
export interface FormulaCell {
  readonly raw?: string | number
  /** 套了日期格式的數字是日期 */
  readonly style?: { readonly numFmt?: string }
  /** 照文字看，不認數字、公式：匯出的檔案裡存成文字的格子（見 stored.ts） */
  readonly text?: boolean
}

/** 公式結果：數字、文字；布林是 'TRUE' / 'FALSE'，錯誤是 '#DIV/0!' 這類字串 */
export type FormulaValue = string | number

/** 一格的結果 */
export interface CellResult {
  /** 手打的照打的（直接帶過來的也是：=A1，A1 是 2026/2/1）；算出來的日期是一個數字 */
  value: FormulaValue
  /** 是數字的話，多少；文字、錯誤、TRUE 是 null */
  number: number | null
  /** 數字要照什麼格式顯示：那一格指定的；沒有指定的，=TODAY()、=A1+7、2026/2/1 是日期，1,234 有千分位。沒有的是空的 */
  format: string
}

/**
 * 算過的結果。工作表的內容沒變時一直用同一份，每一格公式只算一次；任何一格改了就換一份新的。
 */
export interface FormulaResults {
  /** 每一格公式的值，鍵是「工作表編號!A1」 */
  values: Map<string, Scalar>
  /** 公式寫錯的格子（語法、引數個數） */
  broken: Set<string>
  /** 每張工作表用到第幾列、第幾欄 */
  extents: Map<FormulaSheet, { rows: number; cols: number }>
  /** 範圍裡讀過的格子，[欄][列] */
  read: Map<FormulaSheet, Scalar[][]>
}

export function createResults(): FormulaResults {
  return { values: new Map(), broken: new Set(), extents: new Map(), read: new Map() }
}

export interface EvaluateOptions {
  /** 跨工作表參照（Sheet2!A1）時依名稱找工作表；找不到是 #REF! */
  resolveSheet?: (name: string) => FormulaSheet | undefined
  /** 算過的結果；沒給就只在這一次求值裡共用 */
  results?: FormulaResults
  /** NOW、TODAY 是什麼時候；沒給是現在 */
  now?: Date
  /** formulaResult 的公式在哪一格：ROW()、COLUMN() */
  at?: CellPos
}

/** 一格參照一格，一口氣最多往下走幾格；再深的先另外算好（見 settle），堆疊才不會用完 */
const MAX_DEPTH = 256

/** 一次求值的進度 */
interface Run {
  options: EvaluateOptions
  results: FormulaResults
  /** 正在算的公式格，由外到內 */
  path: string[]
  /** 正在算的公式格 → 在 path 的第幾個 */
  at: Map<string, number>
  /** 這一口氣從 path 的第幾個開始 */
  base: number
}

interface Context {
  sheet: FormulaSheet
  run: Run
  at?: CellPos
}

/** 太深了：先把這一格算好再回來 */
class TooDeep {
  constructor(
    readonly sheet: FormulaSheet,
    readonly r: number,
    readonly c: number
  ) {}
}

// ---------------------------------------------------------------------------
// 解析結果跟著儲存格走：任何一格改了，公式都要重算，但公式本身沒變就不用重新解析
// ---------------------------------------------------------------------------

const parsed = new WeakMap<FormulaCell, { raw: string; node: Node | FormulaSyntaxError }>()
const typedIn = new WeakMap<FormulaCell, { raw: string | number; value: Scalar }>()

/** 指定了格式的照指定的：46054 套日期格式是日期，2026/2/1 套 0 是一般的數字。=A1 看起來跟 A1 一樣 */
function styled(value: Scalar, { style }: FormulaCell): Scalar {
  const n = style?.numFmt ? numberIn(value) : null
  return n === null ? value : new Looked(n, style!.numFmt!, value instanceof Looked ? value.typed : undefined)
}

/** 不是公式的一格是什麼：2026/2/1、1,234 是數字 */
function typedValue(cell: FormulaCell | undefined): Scalar {
  const raw = cell?.raw
  if (raw === undefined) return BLANK
  if (cell!.text) return String(raw)
  if (typeof raw === 'number' && !cell!.style?.numFmt) return raw
  const known = typedIn.get(cell!)
  if (known?.raw === raw) return known.value
  const value = styled(literalValue(raw), cell!)
  typedIn.set(cell!, { raw, value })
  return value
}

const lookOf = (value: Scalar): Omit<CellResult, 'value'> => ({ number: numberIn(value), format: value instanceof Looked ? value.format : '' })

/** 不是公式的一格：照打的，連是多少一起 */
export const typedResult = (cell: FormulaCell | undefined): CellResult => ({ value: cell?.raw ?? '', ...lookOf(typedValue(cell)) })

function parse(formula: string): Node | FormulaSyntaxError {
  try {
    return parseFormula(formula)
  } catch (e) {
    if (e instanceof FormulaSyntaxError) return e
    throw e
  }
}

function formulaOf(cell: FormulaCell, raw: string): Node | FormulaSyntaxError {
  const known = parsed.get(cell)
  if (known?.raw === raw) return known.node
  const node = parse(raw.slice(1))
  parsed.set(cell, { raw, node })
  return node
}

// ---------------------------------------------------------------------------
// 儲存格與範圍
// ---------------------------------------------------------------------------

const sheetIds = new WeakMap<FormulaSheet, number>()
let nextSheetId = 1
function sheetId(sheet: FormulaSheet): number {
  let id = sheetIds.get(sheet)
  if (id === undefined) {
    id = nextSheetId++
    sheetIds.set(sheet, id)
  }
  return id
}

function cellValue(sheet: FormulaSheet, r: number, c: number, run: Run): Scalar {
  const ref = cellRef(r, c)
  const cell = sheet.cells[ref]
  const raw = cell?.raw
  if (typeof raw !== 'string' || !raw.startsWith('=') || cell!.text) return typedValue(cell)

  const { values, broken } = run.results
  const key = sheetId(sheet) + '!' + ref
  const known = values.get(key)
  if (known !== undefined) return known

  // 繞回自己：Excel 會警告並顯示 0。繞的這一圈每一格都是 0，從哪一格開始算都一樣
  const from = run.at.get(key)
  if (from !== undefined) {
    for (let i = from; i < run.path.length; i++) values.set(run.path[i], 0)
    return 0
  }
  if (run.path.length - run.base >= MAX_DEPTH) throw new TooDeep(sheet, r, c)

  run.at.set(key, run.path.length)
  run.path.push(key)
  let value: Scalar
  const node = formulaOf(cell!, raw)
  try {
    if (node instanceof FormulaSyntaxError) throw node
    value = styled(resultOf(node, { sheet, run, at: { r, c } }), cell!)
  } catch (e) {
    // 寫錯的公式：只讓那一格失效（Excel 不允許輸入這種公式，這裡當成 #NAME?），不要讓參照它的公式跟著失效。
    // 太深的不收回 path：外圈還沒算完，裡面的繞回來要認得出來
    if (!(e instanceof FormulaSyntaxError)) throw e
    broken.add(key)
    value = err('#NAME?')
  }
  run.path.pop()
  run.at.delete(key)
  // 算的時候發現自己在圈子裡：已經定成 0 了
  if (!values.has(key)) values.set(key, value)
  return values.get(key)!
}

/**
 * 累計（=C1+B2）這種一格接一格的公式可以長達幾千格，一路遞迴下去堆疊會用完。
 * 太深時停下來，先把深處那一格算好（結果記著），再從頭算一次外面的。
 *
 * ⚠️ 原本超過 256 格就當成 0：300 列的累計從第 257 列開始算錯，而且看不出來。
 */
function settle<T>(run: Run, work: () => T): T {
  const deeper: { cell: TooDeep; base: number }[] = []
  for (;;) {
    const top = deeper[deeper.length - 1]
    run.base = top?.base ?? 0
    // 上一次走到一半的路重走一次
    for (const key of run.path.splice(run.base)) run.at.delete(key)
    try {
      if (!top) return work()
      cellValue(top.cell.sheet, top.cell.r, top.cell.c, run)
      deeper.pop()
    } catch (e) {
      if (!(e instanceof TooDeep)) throw e
      deeper.push({ cell: e, base: run.path.length })
    }
  }
}

/** 工作表實際使用到的最大列 / 欄（整欄 A:A、整列 1:1 只掃到這裡） */
function usedExtent(sheet: FormulaSheet, { extents }: FormulaResults): { rows: number; cols: number } {
  const known = extents.get(sheet)
  if (known) return known
  let rows = 0
  let cols = 0
  for (const key in sheet.cells) {
    const m = key.match(/^([A-Z]+)(\d+)$/)
    if (!m) continue
    rows = Math.max(rows, Number(m[2]))
    cols = Math.max(cols, colIndex(m[1]))
  }
  extents.set(sheet, { rows, cols })
  return { rows, cols }
}

function refValue(node: Extract<Node, { type: 'ref' }>, ctx: Context): Value {
  let sheet = ctx.sheet
  if (node.sheet !== null) {
    const found = ctx.run.options.resolveSheet?.(node.sheet)
    if (!found) return err('#REF!')
    sheet = found
  }
  const end: RefEnd = node.end ?? node.start
  let r1 = node.start.r
  let r2 = end.r
  let c1 = node.start.c
  let c2 = end.c
  if (r1 === null || r2 === null || c1 === null || c2 === null) {
    const extent = usedExtent(sheet, ctx.run.results)
    if (r1 === null || r2 === null) {
      r1 = 1
      r2 = Math.max(1, extent.rows)
    }
    if (c1 === null || c2 === null) {
      c1 = 1
      c2 = Math.max(1, extent.cols)
    }
  }
  const top = Math.min(r1, r2)
  const left = Math.min(c1, c2)
  const rows = Math.abs(r2 - r1) + 1
  const cols = Math.abs(c2 - c1) + 1
  if (!node.end) return cellValue(sheet, top, left, ctx.run)
  const { read } = ctx.run.results
  const columns = read.get(sheet) ?? []
  read.set(sheet, columns)
  const range: RangeValue = {
    kind: 'range',
    rows,
    cols,
    // ✅ 讀過的記著：=COUNTIF(A:A,A2) 往下拉 2,000 列，每一格要看 2,000 次。空白的不記，A1:A1048576 多半是空的
    at(i, j) {
      const column = (columns[left + j] ??= [])
      const known = column[top + i]
      if (known !== undefined) return known
      const value = cellValue(sheet, top + i, left + j, ctx.run)
      if (value !== BLANK) column[top + i] = value
      return value
    },
  }
  return range
}

// ---------------------------------------------------------------------------
// 運算子
// ---------------------------------------------------------------------------

function arithmetic(op: string, a: number, b: number): Scalar {
  let n: number
  switch (op) {
    case '+':
      n = a + b
      break
    case '-':
      n = a - b
      break
    case '*':
      n = a * b
      break
    case '/':
      if (b === 0) return err('#DIV/0!')
      n = a / b
      break
    case '^':
      if (a === 0 && b === 0) return err('#NUM!')
      if (a === 0 && b < 0) return err('#DIV/0!')
      n = a ** b
      break
    default:
      return err('#VALUE!')
  }
  return Number.isFinite(n) ? n : err('#NUM!')
}

const seconds = (look: Looked): string => (look.format.includes('s') ? ':ss' : '')

/**
 * 加減之後還是日期、時間的，照什麼格式顯示：日期 +7 是一週後，下班減上班是多久。其他的是一般的數字，''：
 * 日期相減是天數，時數 ×24 是幾小時。
 */
function lookAfter(op: string, a: Scalar, b: Scalar): string {
  if (op !== '+' && op !== '-') return ''
  const [x, y] = [a, b].map((v) => (v instanceof Looked && v.kind ? v : null))
  if (!x || !y) return x ? x.format : y && op === '+' ? y.format : ''
  // 都看得到幾點：差多久。加起來可能超過一天
  const timed = (look: Looked) => /h/.test(look.format)
  if (x.kind === y.kind) return timed(x) && timed(y) && (op === '-' || x.kind === 'time') ? `[h]:mm${seconds(x) || seconds(y)}` : ''
  const [day, time] = x.kind === 'day' ? [x, y] : [y, x]
  if (day === y && op === '-') return ''
  return timed(day) ? day.format : `${day.format} hh:mm${seconds(time)}`
}

function binary(node: Extract<Node, { type: 'binary' }>, ctx: Context): Scalar {
  // 由左至右，先遇到的錯誤先傳出（與 Excel 相同）
  const a = toScalar(evaluate(node.left, ctx))
  if (isError(a)) return a
  const b = toScalar(evaluate(node.right, ctx))
  if (isError(b)) return b

  switch (node.op) {
    case '&': {
      const x = toText(a)
      const y = toText(b)
      return isError(x) ? x : isError(y) ? y : x + y
    }
    case '=':
    case '<>':
    case '<':
    case '>':
    case '<=':
    case '>=': {
      const d = compareValues(a, b)
      switch (node.op) {
        case '=':
          return d === 0
        case '<>':
          return d !== 0
        case '<':
          return d < 0
        case '>':
          return d > 0
        case '<=':
          return d <= 0
        default:
          return d >= 0
      }
    }
    default: {
      const x = toNumber(a)
      if (isError(x)) return x
      const y = toNumber(b)
      if (isError(y)) return y
      const n = arithmetic(node.op, x, y)
      const format = lookAfter(node.op, a, b)
      return typeof n === 'number' && format ? new Looked(n, format) : n
    }
  }
}

function evaluate(node: Node, ctx: Context): Value {
  switch (node.type) {
    case 'number':
    case 'string':
    case 'boolean':
      return node.value
    case 'error':
      return err(node.code)
    case 'missing':
      return BLANK
    case 'name':
      // 沒有定義名稱的功能：任何名稱都是 #NAME?（Excel 打錯函式名、忘了加引號時的結果）
      return err('#NAME?')
    case 'ref':
      return refValue(node, ctx)
    case 'unary': {
      const v = toScalar(evaluate(node.operand, ctx))
      const n = toNumber(v)
      if (isError(n)) return n
      return node.op === '-' ? -n : v instanceof Looked ? v : n
    }
    case 'percent': {
      const v = toNumber(toScalar(evaluate(node.operand, ctx)))
      return isError(v) ? v : v / 100
    }
    case 'binary':
      return binary(node, ctx)
    case 'call': {
      const fn = FUNCTIONS[node.name]
      if (!fn) return err('#NAME?')
      if (node.args.length < fn.min || node.args.length > (fn.max ?? Infinity)) {
        throw new FormulaSyntaxError(`${node.name} 的引數個數不對`)
      }
      const fctx: FunctionContext = {
        evaluate: (n) => evaluate(n, ctx),
        scalar: (n) => toScalar(evaluate(n, ctx)),
        now: ctx.run.options.now,
        at: ctx.at,
      }
      return fn.call(node.args, fctx)
    }
  }
}

/** 一條公式的結果：空白（=A1 而 A1 是空的）是 0；一格放不下的文字是 #VALUE! */
function resultOf(node: Node, ctx: Context): Scalar {
  const value = toScalar(evaluate(node, ctx))
  if (typeof value === 'string' && value.length > MAX_TEXT) return err('#VALUE!')
  return value === BLANK ? 0 : value
}

/** 內部值 → 對外的顯示值 */
function toFormulaValue(s: Scalar): FormulaValue {
  if (s === BLANK) return 0
  if (typeof s === 'number') return cleanNumber(s)
  if (s instanceof Looked) return s.typed ?? cleanNumber(s.n)
  if (typeof s === 'boolean') return s ? 'TRUE' : 'FALSE'
  if (s instanceof FormulaError) return s.code
  return s
}

const resultFrom = (value: Scalar): CellResult => ({ value: toFormulaValue(value), ...lookOf(value) })

/**
 * 求值一條公式（不含前導 `=`）。
 *
 * 語法錯誤時回傳 null —— 呼叫端據此顯示原始公式字串。
 * 其餘情況都有值：算不出來的是 Excel 的錯誤值（'#DIV/0!'、'#NAME?' …）。
 */
export function formulaResult(expr: string, sheet: FormulaSheet, options: EvaluateOptions = {}): CellResult | null {
  if (expr.trim() === '') return null
  const node = parse(expr)
  if (node instanceof FormulaSyntaxError) return null
  const run = start(options)
  try {
    return resultFrom(settle(run, () => resultOf(node, { sheet, run, at: options.at })))
  } catch (e) {
    if (e instanceof FormulaSyntaxError) return null
    throw e
  }
}

/** 只要值的 `formulaResult` */
export const evaluateFormula = (expr: string, sheet: FormulaSheet, options?: EvaluateOptions): FormulaValue | null =>
  formulaResult(expr, sheet, options)?.value ?? null

/**
 * 工作表裡某一格公式的結果。
 * 公式寫錯（語法、引數個數）時回傳 null，跟 evaluateFormula 一樣。
 */
export function evaluateCell(
  sheet: FormulaSheet,
  r: number,
  c: number,
  options: EvaluateOptions = {}
): CellResult | null {
  const run = start(options)
  const value = settle(run, () => cellValue(sheet, r, c, run))
  if (run.results.broken.has(sheetId(sheet) + '!' + cellRef(r, c))) return null
  return resultFrom(value)
}

function start(options: EvaluateOptions): Run {
  return { options, results: options.results ?? createResults(), path: [], at: new Map(), base: 0 }
}

/** 引擎支援的函式名稱（給自動完成與測試用） */
export const SUPPORTED_FUNCTIONS = Object.keys(FUNCTIONS)
