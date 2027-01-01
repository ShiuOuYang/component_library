/**
 * 公式函式庫
 *
 * ⚠️ 原本只有 SUM / AVERAGE / MIN / MAX / COUNT / IF 六個。
 *    業務試算表最常用的 VLOOKUP、SUMIF、COUNTIF、IFERROR、ROUND、LEFT… 都會顯示公式原文。
 *
 * 每個函式拿到的是「還沒求值的引數語法樹」，自己決定要不要求值 ——
 * IF / IFERROR / AND 這類函式因此可以只算需要的那一支（與 Excel 相同），
 * 也不會因為沒走到的分支裡有錯誤就整條出錯。
 *
 * 型別規則照 Excel（見 value.ts）：
 *   - 彙總函式（SUM、AVERAGE…）對「範圍」只取數字，略過文字、布林與空白；
 *     直接寫在引數裡的值則會轉型："3" 算 3、TRUE 算 1、"abc" 是 #VALUE!
 *   - 範圍裡有錯誤值時，彙總結果就是那個錯誤
 *
 * 日期、時間算出來還是日期、時間（最晚的交期、總共幾小時），連格式一起傳回去，見 value.ts 的 Looked。
 */
import type { CellPos } from './cellRef'
import type { Node } from './parser'
import {
  addMonths,
  dateKind,
  dateToSerial,
  endOfMonth,
  formatSerial,
  isDateFormat,
  MAX_SERIAL,
  nowSerial,
  readDate,
  serialToParts,
  timeToFraction,
  todaySerial,
} from './dates'
import {
  BLANK,
  cleanNumber,
  compareAlike,
  err,
  isError,
  isRange,
  Looked,
  MAX_TEXT,
  numberIn,
  rangeItems,
  rangeOf,
  toBoolean,
  toNumber,
  toText,
  type Comparable,
  type FormulaError,
  type RangeValue,
  type Scalar,
  type Value,
} from './value'
import { commonFormat, formatNumber, roundHalfAway } from './numberFormat'
import { half, readTyped } from './typed'

export interface FunctionContext {
  evaluate: (node: Node) => Value
  scalar: (node: Node) => Scalar
  /** NOW、TODAY 是什麼時候；沒給是現在 */
  now?: Date
  /** 公式在哪一格；不在格子裡的沒有 */
  at?: CellPos
}

export interface FunctionDef {
  min: number
  max?: number
  call: (args: Node[], ctx: FunctionContext) => Value
}

// ---------------------------------------------------------------------------
// 引數輔助
// ---------------------------------------------------------------------------

const isMissing = (n: Node | undefined) => n === undefined || n.type === 'missing'

function num(ctx: FunctionContext, node: Node | undefined, fallback = 0): number | FormulaError {
  if (isMissing(node)) return fallback
  return toNumber(ctx.scalar(node!))
}

function text(ctx: FunctionContext, node: Node | undefined, fallback = ''): string | FormulaError {
  if (isMissing(node)) return fallback
  return toText(ctx.scalar(node!))
}

function bool(ctx: FunctionContext, node: Node | undefined, fallback: boolean): boolean | FormulaError {
  if (isMissing(node)) return fallback
  return toBoolean(ctx.scalar(node!))
}

/** 單一值也當成 1×1 的範圍 */
function asRange(v: Value): RangeValue {
  if (isRange(v)) return v
  return rangeOf(1, 1, () => v)
}

/** 要當成範圍的引數；本身就是錯誤值時把錯誤傳出去（不是當成一格裝著錯誤的範圍） */
function rangeArg(ctx: FunctionContext, node: Node): RangeValue | FormulaError {
  const v = ctx.evaluate(node)
  return isError(v) ? v : asRange(v)
}

/** 取第一個錯誤；全部都不是錯誤時回傳 null */
function firstError(...vs: unknown[]): FormulaError | null {
  for (const v of vs) if (isError(v)) return v
  return null
}

/** 彙總函式看到的數字；日期、時間連樣子一起 */
type Figure = number | Looked
const sizeOf = (figure: Figure): number => (typeof figure === 'number' ? figure : figure.n)
const isDay = (v: Scalar): boolean => v instanceof Looked && v.kind === 'day'
/** 手打的日期 */
const isTypedDay = (v: Scalar): boolean => isDay(v) && (v as Looked).typed !== undefined

/**
 * 一塊範圍裡的數字放進 out，文字、空白不算；手打的日期另外放在 days。傳回第一個錯誤值。
 */
function gather(items: Iterable<Scalar>, out: Figure[], days: Figure[]): FormulaError | null {
  let error: FormulaError | null = null
  for (const item of items) {
    if (typeof item === 'number') out.push(item)
    else if (isError(item)) error ??= item
    else if (item instanceof Looked) (isTypedDay(item) ? days : out).push(item)
  }
  return error
}

/**
 * 範圍裡手打的日期，跟數字混在一起時不算：第一列打著日期的那一欄加總、取最大，要的是下面的數字。
 * 全部都是日期的才算（最早、最晚的交期）。
 *
 * ⚠️ 這裡跟 Excel 不一樣：Excel 會把 2026/2/1 當成 46054 加進去
 */
const withDays = (out: Figure[], days: Figure[]): Figure[] => (days.length && out.every(isDay) ? [...out, ...days] : out)

/**
 * 彙總函式的數字收集（SUM、AVERAGE、MIN、MAX、PRODUCT…）
 *   範圍、格子：只取數字，錯誤值往外傳
 *   直接的值：轉成數字，轉不了是 #VALUE!
 */
function figuresIn(args: Node[], ctx: FunctionContext): Figure[] | FormulaError {
  const out: Figure[] = []
  const days: Figure[] = []
  for (const arg of args) {
    if (arg.type === 'missing') {
      out.push(0)
      continue
    }
    const v = ctx.evaluate(arg)
    if (isRange(v)) {
      const error = gather(rangeItems(v), out, days)
      if (error) return error
      continue
    }
    if (isError(v)) return v
    // 🔧 指著一格的跟範圍一樣，文字略過（Excel 也是）：原本 =SUM(A1,B1) 的 A1 是「缺料」時整條是 #VALUE!
    const n = arg.type === 'ref' ? numberIn(v) : toNumber(v)
    if (isError(n)) return n
    if (n !== null) out.push(v instanceof Looked ? v : n)
  }
  return withDays(out, days)
}

const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)

/** 一串日期或時間算出來的，照什麼樣子顯示。`format` 是它們共同的樣子，日期、時間混在一起的是空的 */
type Manner = (n: number, format: string, dated: Looked[]) => Scalar
/** 跟原本的一樣：平均 */
const alike: Manner = (n, format) => (format ? new Looked(n, format) : n)
/** 就是其中一個：最大、最小 */
const oneOf: Manner = (n, format, dated) => dated.find((one) => one.n === n) ?? alike(n, format, dated)
/** 時數加起來多半超過一天；日期加起來沒有意義，就是一個數字 */
const total: Manner = (n, format) => (dateKind(format) === 'time' ? new Looked(n, format.includes('s') ? '[h]:mm:ss' : '[h]:mm') : n)

const isDated = (figure: Figure): figure is Looked => typeof figure !== 'number' && figure.kind !== null

/** 算那一串數字 */
function computed(figures: Figure[], fn: (ns: number[]) => number | FormulaError, manner?: Manner): Scalar {
  const n = fn(figures.map(sizeOf))
  if (!manner || isError(n) || !figures.every(isDated)) return n
  return manner(n, commonFormat(figures.map((one) => one.format)), figures)
}

/** ROW、COLUMN：那一格在第幾列、第幾欄。🔧 沒有給的是公式自己那一格：=ROW()-1 是第幾筆 */
const placeOf = (axis: 'r' | 'c'): FunctionDef => ({
  min: 0,
  max: 1,
  call: ([ref], { at }) => (ref ? ref.type === 'ref' && ref.start[axis] : at?.[axis]) || err('#VALUE!'),
})

function aggregate(fn: (ns: number[]) => number | FormulaError, manner?: Manner): FunctionDef {
  return {
    min: 1,
    call: (args, ctx) => {
      const figures = figuresIn(args, ctx)
      return isError(figures) ? figures : computed(figures, fn, manner)
    },
  }
}

// ---------------------------------------------------------------------------
// 條件（COUNTIF、SUMIF…）
// ---------------------------------------------------------------------------

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Excel 的萬用字元：* 任意字串、? 單一字元、~ 跳脫 */
function wildcardRegExp(pattern: string): RegExp {
  let re = ''
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i]
    if (ch === '~' && i + 1 < pattern.length && '*?~'.includes(pattern[i + 1])) {
      re += escapeRegExp(pattern[++i])
    } else if (ch === '*') re += '[\\s\\S]*'
    else if (ch === '?') re += '[\\s\\S]'
    else re += escapeRegExp(ch)
  }
  return new RegExp('^' + re + '$', 'i')
}

const hasWildcard = (s: string) => /[*?~]/.test(s)

/** 照樣式比看得到的字：文字、手打的日期。數字、空白沒有字，"*" 也對不到 */
function matches(re: RegExp, v: Scalar): boolean {
  const words = v instanceof Looked ? v.typed : v
  return typeof words === 'string' && re.test(words)
}

/** 2000 年到 2099 年的序號：條件裡的數字是日期（"<"&TODAY() 是 "<46386"） */
const looksLikeDay = (n: number): boolean => n >= 36526 && n < 73051

/**
 * 數字的條件。手打的日期只跟日期比：">100" 不會算進標題列的 2026/2/1。
 * 等於、不等於的時候，看起來是那個數字的文字也算：=LEFT(A1,3) 是 "001"，COUNTIF(B:B,1) 數得到（跟 Excel 一樣）
 */
function sized(op: string, n: number, day: boolean): (cell: Scalar) => boolean {
  const same = op === '' || op === '=' || op === '<>'
  const seen = (cell: Scalar): number | null => {
    if (typeof cell === 'string') return same ? (readTyped(cell)?.n ?? null) : null
    return isTypedDay(cell) && !day && !looksLikeDay(n) ? null : numberIn(cell)
  }
  if (op === '<>') return (cell) => seen(cell) !== n
  return (cell) => {
    const own = seen(cell)
    if (own === null) return false
    switch (op) {
      case '<':
        return own < n
      case '>':
        return own > n
      case '<=':
        return own <= n
      case '>=':
        return own >= n
      default:
        return own === n
    }
  }
}

/**
 * 把條件（">5"、"<>完成"、"蘋果*"、5）轉成判斷函式。
 * 規則照 Excel：
 *   - 數字條件只比對數字格；">50%"、"<2026/3/1" 也是數字
 *   - 文字條件不分大小寫、支援萬用字元（手打的日期照打的看："2026/2*"）
 *   - ""   比對空白格；"<>" 比對非空白格
 */
function criterion(c: Scalar): ((cell: Scalar) => boolean) | FormulaError {
  if (isError(c)) return c
  const n = numberIn(c)
  if (n !== null) return sized('=', n, isDay(c))
  if (typeof c === 'boolean') return (cell) => cell === c
  if (typeof c !== 'string') return (cell) => cell === BLANK || cell === ''

  const m = c.match(/^(<=|>=|<>|<|>|=)?([\s\S]*)$/)!
  const op = m[1] ?? ''
  const operand = m[2]
  const typed = readTyped(operand)
  const upper = operand.toUpperCase()

  if (typed) return sized(op, typed.n, dateKind(typed.format) === 'day')

  if (upper === 'TRUE' || upper === 'FALSE') {
    const b = upper === 'TRUE'
    if (op === '<>') return (cell) => cell !== b
    if (op === '' || op === '=') return (cell) => cell === b
  }

  if (operand === '') {
    if (op === '<>') return (cell) => cell !== BLANK && cell !== ''
    if (op === '=') return (cell) => cell === BLANK
    if (op === '') return (cell) => cell === BLANK || cell === ''
  }

  if (op === '' || op === '=' || op === '<>') {
    const re = wildcardRegExp(operand)
    return op === '<>' ? (cell) => !matches(re, cell) : (cell) => matches(re, cell)
  }

  // 文字的大小比較
  const lower = operand.toLowerCase()
  return (cell) => {
    if (typeof cell !== 'string') return false
    const l = cell.toLowerCase()
    switch (op) {
      case '<':
        return l < lower
      case '>':
        return l > lower
      case '<=':
        return l <= lower
      default:
        return l >= lower
    }
  }
}

/**
 * *IFS 系列共用：回傳符合所有條件的位置（依列展開的索引）。
 * 每個條件範圍都要與第一個同樣大小，否則是 #VALUE!
 */
function matchingIndexes(
  pairs: [Node, Node][],
  ctx: FunctionContext,
  shape?: RangeValue
): { indexes: number[]; rows: number; cols: number } | FormulaError {
  let rows = shape?.rows ?? -1
  let cols = shape?.cols ?? -1
  let indexes: number[] | null = null
  for (const [rangeNode, critNode] of pairs) {
    const range = rangeArg(ctx, rangeNode)
    if (isError(range)) return range
    if (rows === -1) {
      rows = range.rows
      cols = range.cols
    } else if (range.rows !== rows || range.cols !== cols) return err('#VALUE!')
    const test = criterion(ctx.scalar(critNode))
    if (isError(test)) return test
    const hits: number[] = []
    const candidates = indexes ?? Array.from({ length: rows * cols }, (_, i) => i)
    for (const idx of candidates) {
      if (test(range.at(Math.floor(idx / cols), idx % cols))) hits.push(idx)
    }
    indexes = hits
  }
  return { indexes: indexes ?? [], rows, cols }
}

function pairsFrom(args: Node[], start: number): [Node, Node][] | FormulaError {
  if ((args.length - start) % 2 !== 0) return err('#VALUE!')
  const pairs: [Node, Node][] = []
  for (let i = start; i < args.length; i += 2) pairs.push([args[i], args[i + 1]])
  return pairs
}

/** 算符合條件的那幾格 */
function ofItems(items: Scalar[], fn: (ns: number[]) => number | FormulaError, manner: Manner): Scalar {
  const out: Figure[] = []
  const days: Figure[] = []
  return gather(items, out, days) ?? computed(withDays(out, days), fn, manner)
}

/** SUMIFS / AVERAGEIFS / MAXIFS / MINIFS：第一個引數是要彙總的範圍 */
function conditionalOver(fn: (ns: number[]) => number | FormulaError, manner: Manner): FunctionDef {
  return {
    min: 3,
    call: (args, ctx) => {
      const target = rangeArg(ctx, args[0])
      if (isError(target)) return target
      const pairs = pairsFrom(args, 1)
      if (isError(pairs)) return pairs
      const hit = matchingIndexes(pairs, ctx, target)
      if (isError(hit)) return hit
      return ofItems(hit.indexes.map((idx) => target.at(Math.floor(idx / hit.cols), idx % hit.cols)), fn, manner)
    },
  }
}

/** SUMIF / AVERAGEIF：(條件範圍, 條件, [要彙總的範圍]) */
function conditionalSingle(fn: (ns: number[]) => number | FormulaError, manner: Manner): FunctionDef {
  return {
    min: 2,
    max: 3,
    call: (args, ctx) => {
      const range = rangeArg(ctx, args[0])
      if (isError(range)) return range
      const target = isMissing(args[2]) ? range : rangeArg(ctx, args[2])
      if (isError(target)) return target
      const test = criterion(ctx.scalar(args[1]))
      if (isError(test)) return test
      const hits: Scalar[] = []
      for (let i = 0; i < range.rows; i++) {
        // 要彙總的範圍依條件範圍的大小對齊左上角（Excel 的行為）
        for (let j = 0; j < range.cols; j++) if (test(range.at(i, j))) hits.push(target.at(i, j))
      }
      return ofItems(hits, fn, manner)
    },
  }
}

const average = (ns: number[]) => (ns.length ? sum(ns) / ns.length : err('#DIV/0!'))
const least = (ns: number[]) => (ns.length ? Math.min(...ns) : 0)
const most = (ns: number[]) => (ns.length ? Math.max(...ns) : 0)

// ---------------------------------------------------------------------------
// 查閱
// ---------------------------------------------------------------------------

/** 比 target 大是正數，小是負數，一樣是 0；空白、錯誤值、不同種的（5 跟 "5"）不能比，是 null */
const distance = (cell: Scalar, target: Comparable): number | null =>
  cell === BLANK || target === BLANK || isError(cell) ? null : compareAlike(cell, target)

/** 精確比對：文字不分大小寫，可選擇支援萬用字元 */
function matcher(target: Comparable, wildcard: boolean): (cell: Scalar) => boolean {
  if (!wildcard || typeof target !== 'string' || !hasWildcard(target)) return (cell) => distance(cell, target) === 0
  const re = wildcardRegExp(target)
  return (cell) => matches(re, cell)
}

/**
 * 在一維序列裡找位置（0 起算）；找不到回傳 -1。
 *   mode  0：精確（支援萬用字元）
 *   mode  1：精確，否則小於它的最大值（序列需遞增，與 Excel 的 MATCH / VLOOKUP 近似比對相同）
 *   mode -1：精確，否則大於它的最小值（序列需遞減）
 */
function findIndex(target: Comparable, items: Scalar[], mode: 0 | 1 | -1): number {
  if (mode === 0) return items.findIndex(matcher(target, true))
  let found = -1
  for (let i = 0; i < items.length; i++) {
    const d = distance(items[i], target)
    if (d === null) continue
    if (mode === 1) {
      if (d <= 0) found = i
      else break
    } else {
      if (d >= 0) found = i
      else break
    }
  }
  return found
}

function lookupTable(orientation: 'v' | 'h'): FunctionDef {
  return {
    min: 3,
    max: 4,
    call: (args, ctx) => {
      const target = ctx.scalar(args[0])
      if (isError(target)) return target
      const table = rangeArg(ctx, args[1])
      if (isError(table)) return table
      const index = num(ctx, args[2])
      if (isError(index)) return index
      const approx = bool(ctx, args[3], true)
      if (isError(approx)) return approx
      const k = Math.trunc(index)
      const span = orientation === 'v' ? table.cols : table.rows
      if (k < 1) return err('#VALUE!')
      if (k > span) return err('#REF!')
      const length = orientation === 'v' ? table.rows : table.cols
      const keys = Array.from({ length }, (_, i) => (orientation === 'v' ? table.at(i, 0) : table.at(0, i)))
      const i = findIndex(target, keys, approx ? 1 : 0)
      if (i === -1) return err('#N/A')
      return orientation === 'v' ? table.at(i, k - 1) : table.at(k - 1, i)
    },
  }
}

function vector(range: RangeValue): Scalar[] | FormulaError {
  if (range.rows !== 1 && range.cols !== 1) return err('#N/A')
  return [...rangeItems(range)]
}

// ---------------------------------------------------------------------------
// 日期引數
// ---------------------------------------------------------------------------

/** 沒有別的樣子可以照的日期、時間這樣顯示 */
const DAY = 'yyyy-mm-dd'
const TIME = 'hh:mm'

/** 是哪一天：數字（序號）或日期文字；超出 Excel 日期範圍是 #NUM! */
function serialIn(v: Scalar): number | FormulaError {
  const n = toNumber(v)
  if (isError(n)) return n
  return n < 0 || n >= MAX_SERIAL + 1 ? err('#NUM!') : n
}

const dateArg = (ctx: FunctionContext, node: Node): number | FormulaError => serialIn(ctx.scalar(node))

/** 算出來的日期；從哪一天算的，就照那一天的樣子 */
function asDay(serial: number | null, from?: Scalar): Scalar {
  if (serial === null) return err('#NUM!')
  return new Looked(serial, from instanceof Looked && from.kind === 'day' ? dayOnly(from.format) : DAY)
}

/** EDATE、EOMONTH：幾個月後的哪一天 */
function monthsFrom(shift: (serial: number, months: number) => number | null): FunctionDef {
  return {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const from = ctx.scalar(args[0])
      const d = serialIn(from)
      const months = num(ctx, args[1])
      if (isError(d)) return d
      return isError(months) ? months : asDay(shift(d, months), from)
    },
  }
}

function datePart(pick: (p: ReturnType<typeof serialToParts>) => number): FunctionDef {
  return {
    min: 1,
    max: 1,
    call: (args, ctx) => {
      const d = dateArg(ctx, args[0])
      return isError(d) ? d : pick(serialToParts(d))
    },
  }
}

/** 假日清單（範圍或單一值）→ 序號集合 */
function holidayArg(ctx: FunctionContext, node: Node | undefined): Set<number> | FormulaError {
  const out = new Set<number>()
  if (isMissing(node)) return out
  const range = rangeArg(ctx, node!)
  if (isError(range)) return range
  for (const v of rangeItems(range)) {
    if (v === BLANK) continue
    if (isError(v)) return v
    const n = toNumber(v)
    if (isError(n)) return n
    out.add(Math.floor(n))
  }
  return out
}

function isWorkday(serial: number, holidays: Set<number>): boolean {
  const w = serialToParts(serial).weekday
  return w !== 0 && w !== 6 && !holidays.has(serial)
}

// ---------------------------------------------------------------------------
// 進位、捨去
// ---------------------------------------------------------------------------

/** 有幾點的日期只留日期：yyyy/m/d hh:mm → yyyy/m/d */
const dayOnly = (format: string): string => format.replace(/(?:"T"|\s*)h.*$/, '')

/**
 * 日期、時間進位、捨去以後還是日期、時間：工時算到 15 分鐘。
 * 算到整天的只剩日期：INT(NOW()) 是今天；時數算到整天是幾天，就是一個數字。
 */
function rounded(v: Scalar, n: number, whole: boolean): Scalar {
  if (!(v instanceof Looked) || !v.kind || (whole && v.kind === 'time')) return n
  return new Looked(n, whole ? dayOnly(v.format) : v.format)
}

/** 進位、捨去到第幾位 */
function roundTo(mode: 'round' | 'up' | 'down', n: number, digits: number): number {
  if (mode === 'round') return roundHalfAway(n, digits)
  const f = 10 ** digits
  const scaled = Number((Math.abs(n) * f).toPrecision(15))
  return (Math.sign(n) * (mode === 'up' ? Math.ceil(scaled) : Math.floor(scaled))) / f
}

function roundWith(mode: 'round' | 'up' | 'down'): FunctionDef {
  return {
    min: 1,
    max: 2,
    call: (args, ctx) => {
      const v = ctx.scalar(args[0])
      const n = toNumber(v)
      const d = num(ctx, args[1])
      if (isError(n)) return n
      if (isError(d)) return d
      const digits = Math.trunc(d)
      return rounded(v, roundTo(mode, n, digits), digits < 1)
    },
  }
}

/** CEILING、FLOOR：進位、捨去到 step 的倍數 */
function stepWith(round: (n: number) => number, byZero: Scalar): FunctionDef {
  return {
    min: 1,
    max: 2,
    call: (args, ctx) => {
      const v = ctx.scalar(args[0])
      const n = toNumber(v)
      const step = num(ctx, args[1], 1)
      if (isError(n)) return n
      if (isError(step)) return step
      return step === 0 ? byZero : rounded(v, round(cleanNumber(n / step)) * step, Number.isInteger(step))
    },
  }
}

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------

/** fn 也拿得到原本的值：日期、時間要照原本的樣子 */
function unaryNumber(fn: (n: number, v: Scalar) => Scalar): FunctionDef {
  return {
    min: 1,
    max: 1,
    call: (args, ctx) => {
      const v = ctx.scalar(args[0])
      const n = toNumber(v)
      return isError(n) ? n : fn(n, v)
    },
  }
}

function unaryText(fn: (s: string) => Scalar): FunctionDef {
  return {
    min: 1,
    max: 1,
    call: (args, ctx) => {
      const s = text(ctx, args[0])
      return isError(s) ? s : fn(s)
    },
  }
}

function isFn(test: (v: Scalar) => boolean): FunctionDef {
  return { min: 1, max: 1, call: (args, ctx) => test(ctx.scalar(args[0])) }
}

function variance(ns: number[], sample: boolean): number | FormulaError {
  const n = ns.length
  if (n === 0 || (sample && n === 1)) return err('#DIV/0!')
  const mean = sum(ns) / n
  return ns.reduce((a, x) => a + (x - mean) ** 2, 0) / (sample ? n - 1 : n)
}

function sqrtOf(v: number | FormulaError): number | FormulaError {
  return isError(v) ? v : Math.sqrt(v)
}

function nth(pick: 'large' | 'small'): FunctionDef {
  return {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const figures = figuresIn([args[0]], ctx)
      if (isError(figures)) return figures
      const k = num(ctx, args[1])
      if (isError(k)) return k
      const idx = Math.ceil(k) - 1
      if (idx < 0 || idx >= figures.length) return err('#NUM!')
      return computed(figures, (ns) => ns.sort((a, b) => (pick === 'large' ? b - a : a - b))[idx], oneOf)
    },
  }
}

const rank: FunctionDef = {
  min: 2,
  max: 3,
  call: (args, ctx) => {
    const n = num(ctx, args[0])
    if (isError(n)) return n
    const figures = figuresIn([args[1]], ctx)
    if (isError(figures)) return figures
    const order = num(ctx, args[2])
    if (isError(order)) return order
    const ns = figures.map(sizeOf)
    if (!ns.includes(n)) return err('#N/A')
    return 1 + ns.filter((x) => (order ? x < n : x > n)).length
  },
}

// ---------------------------------------------------------------------------
// 函式表
// ---------------------------------------------------------------------------

export const FUNCTIONS: Record<string, FunctionDef> = {
  // ---- 數學與統計 ----
  SUM: aggregate(sum, total),
  AVERAGE: aggregate(average, alike),
  /** 這個編輯器的舊別名；匯出時轉成 AVERAGE */
  AVG: aggregate(average, alike),
  MIN: aggregate(least, oneOf),
  MAX: aggregate(most, oneOf),
  PRODUCT: aggregate((ns) => (ns.length ? ns.reduce((a, b) => a * b, 1) : 0)),
  MEDIAN: aggregate((ns) => {
    if (!ns.length) return err('#NUM!')
    const s = [...ns].sort((a, b) => a - b)
    const mid = s.length >> 1
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
  }, oneOf),
  'STDEV.S': aggregate((ns) => sqrtOf(variance(ns, true))),
  STDEV: aggregate((ns) => sqrtOf(variance(ns, true))),
  'STDEV.P': aggregate((ns) => sqrtOf(variance(ns, false))),
  'VAR.S': aggregate((ns) => variance(ns, true)),
  VAR: aggregate((ns) => variance(ns, true)),
  'VAR.P': aggregate((ns) => variance(ns, false)),
  LARGE: nth('large'),
  SMALL: nth('small'),
  RANK: rank,
  'RANK.EQ': rank,

  /** COUNT：範圍、格子裡的數字；直接的值則是「轉得成數字的」（錯誤不算、不往外傳） */
  COUNT: {
    min: 1,
    call: (args, ctx) => {
      const out: Figure[] = []
      const days: Figure[] = []
      for (const arg of args) {
        if (arg.type === 'missing') continue
        const v = ctx.evaluate(arg)
        if (isRange(v)) gather(rangeItems(v), out, days)
        else if (v instanceof Looked) out.push(v)
        else if (typeof v === 'number' || (arg.type !== 'ref' && v !== BLANK && !isError(toNumber(v)))) out.push(0)
      }
      return withDays(out, days).length
    },
  },
  COUNTA: {
    min: 1,
    call: (args, ctx) => {
      let n = 0
      for (const arg of args) {
        if (arg.type === 'missing') continue
        const v = ctx.evaluate(arg)
        if (isRange(v)) {
          for (const item of rangeItems(v)) if (item !== BLANK) n++
        } else n++
      }
      return n
    },
  },
  COUNTBLANK: {
    min: 1,
    max: 1,
    call: (args, ctx) => {
      let n = 0
      for (const item of rangeItems(asRange(ctx.evaluate(args[0])))) if (item === BLANK || item === '') n++
      return n
    },
  },
  COUNTIF: {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const hit = matchingIndexes([[args[0], args[1]]], ctx)
      return isError(hit) ? hit : hit.indexes.length
    },
  },
  COUNTIFS: {
    min: 2,
    call: (args, ctx) => {
      const pairs = pairsFrom(args, 0)
      if (isError(pairs)) return pairs
      const hit = matchingIndexes(pairs, ctx)
      return isError(hit) ? hit : hit.indexes.length
    },
  },
  SUMIF: conditionalSingle(sum, total),
  AVERAGEIF: conditionalSingle(average, alike),
  SUMIFS: conditionalOver(sum, total),
  AVERAGEIFS: conditionalOver(average, alike),
  MAXIFS: conditionalOver(most, oneOf),
  MINIFS: conditionalOver(least, oneOf),
  SUMPRODUCT: {
    min: 1,
    call: (args, ctx) => {
      const ranges = args.map((a) => asRange(ctx.evaluate(a)))
      const { rows, cols } = ranges[0]
      if (ranges.some((r) => r.rows !== rows || r.cols !== cols)) return err('#VALUE!')
      let total = 0
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
          let p = 1
          for (const r of ranges) {
            const v = r.at(i, j)
            if (isError(v)) return v
            p *= numberIn(v) ?? 0
          }
          total += p
        }
      }
      return total
    },
  },

  ROUND: roundWith('round'),
  ROUNDUP: roundWith('up'),
  ROUNDDOWN: roundWith('down'),
  INT: unaryNumber((n, v) => rounded(v, Math.floor(n), true)),
  TRUNC: roundWith('down'),
  ABS: unaryNumber((n, v) => rounded(v, Math.abs(n), false)),
  SIGN: unaryNumber((n) => Math.sign(n)),
  SQRT: unaryNumber((n) => (n < 0 ? err('#NUM!') : Math.sqrt(n))),
  PI: { min: 0, max: 0, call: () => Math.PI },
  /**
   * MOD 的結果與除數同號（Excel）：MOD(-3,2) = 1，JavaScript 的 % 是 -1。
   * 跨過半夜的班：=MOD(B2-A2,1) 是 8:00；日期時間取 1 的餘數是幾點
   */
  MOD: {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const v = ctx.scalar(args[0])
      const n = toNumber(v)
      const d = num(ctx, args[1])
      if (isError(n)) return n
      if (isError(d)) return d
      if (d === 0) return err('#DIV/0!')
      const rest = n - d * Math.floor(n / d)
      if (!(v instanceof Looked) || !v.kind) return rest
      if (v.kind === 'time') return new Looked(rest, v.format)
      return d === 1 && v.format.includes('h') ? new Looked(rest, v.format.includes('s') ? 'hh:mm:ss' : 'hh:mm') : rest
    },
  },
  POWER: {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const a = num(ctx, args[0])
      const b = num(ctx, args[1])
      const e = firstError(a, b)
      if (e) return e
      const r = (a as number) ** (b as number)
      return Number.isFinite(r) ? r : err('#NUM!')
    },
  },
  CEILING: stepWith(Math.ceil, 0),
  FLOOR: stepWith(Math.floor, err('#DIV/0!')),

  // ---- 邏輯 ----
  IF: {
    min: 1,
    max: 3,
    call: (args, ctx) => {
      const cond = toBoolean(ctx.scalar(args[0]))
      if (isError(cond)) return cond
      const branch = cond ? args[1] : args[2]
      // 省略的分支：IF(FALSE, 1) 是 FALSE；IF(TRUE, , 1) 是 0
      if (branch === undefined) return false
      if (branch.type === 'missing') return 0
      return ctx.evaluate(branch)
    },
  },
  IFS: {
    min: 2,
    call: (args, ctx) => {
      if (args.length % 2) return err('#N/A')
      for (let i = 0; i < args.length; i += 2) {
        const cond = toBoolean(ctx.scalar(args[i]))
        if (isError(cond)) return cond
        if (cond) return ctx.evaluate(args[i + 1])
      }
      return err('#N/A')
    },
  },
  SWITCH: {
    min: 3,
    call: (args, ctx) => {
      const target = ctx.scalar(args[0])
      if (isError(target)) return target
      const same = matcher(target, false)
      let i = 1
      for (; i + 1 < args.length; i += 2) if (same(ctx.scalar(args[i]))) return ctx.evaluate(args[i + 1])
      return i < args.length ? ctx.evaluate(args[i]) : err('#N/A')
    },
  },
  CHOOSE: {
    min: 2,
    call: (args, ctx) => {
      const i = num(ctx, args[0])
      if (isError(i)) return i
      const k = Math.trunc(i)
      if (k < 1 || k >= args.length) return err('#VALUE!')
      return ctx.evaluate(args[k])
    },
  },
  IFERROR: {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const v = ctx.evaluate(args[0])
      return isError(v) ? ctx.evaluate(args[1]) : v
    },
  },
  IFNA: {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const v = ctx.evaluate(args[0])
      return isError(v) && v.code === '#N/A' ? ctx.evaluate(args[1]) : v
    },
  },
  AND: logical((vs) => vs.every(Boolean)),
  OR: logical((vs) => vs.some(Boolean)),
  XOR: logical((vs) => vs.filter(Boolean).length % 2 === 1),
  NOT: {
    min: 1,
    max: 1,
    call: (args, ctx) => {
      const b = toBoolean(ctx.scalar(args[0]))
      return isError(b) ? b : !b
    },
  },
  TRUE: { min: 0, max: 0, call: () => true },
  FALSE: { min: 0, max: 0, call: () => false },

  // ---- 查閱 ----
  VLOOKUP: lookupTable('v'),
  HLOOKUP: lookupTable('h'),
  INDEX: {
    min: 2,
    max: 3,
    call: (args, ctx) => {
      const range = rangeArg(ctx, args[0])
      if (isError(range)) return range
      let r = num(ctx, args[1])
      let c = num(ctx, args[2], isMissing(args[2]) ? -1 : 0)
      const e = firstError(r, c)
      if (e) return e
      // 只有一列的範圍只給一個索引時，那是欄號：INDEX(A1:E1, 3) 是 C1
      if (c === -1) {
        if (range.rows === 1 && range.cols > 1) {
          c = r
          r = 1
        } else c = range.cols === 1 ? 1 : 0
      }
      const ri = Math.trunc(r as number)
      const ci = Math.trunc(c as number)
      if (ri < 0 || ci < 0 || ri > range.rows || ci > range.cols) return err('#REF!')
      // 0 代表整欄 / 整列
      if (ri === 0 && ci === 0) return range
      if (ri === 0) return rangeOf(range.rows, 1, (i) => range.at(i, ci - 1))
      if (ci === 0) return rangeOf(1, range.cols, (_, j) => range.at(ri - 1, j))
      return range.at(ri - 1, ci - 1)
    },
  },
  MATCH: {
    min: 2,
    max: 3,
    call: (args, ctx) => {
      const target = ctx.scalar(args[0])
      if (isError(target)) return target
      const source = rangeArg(ctx, args[1])
      if (isError(source)) return source
      const items = vector(source)
      if (isError(items)) return items
      const type = num(ctx, args[2], 1)
      if (isError(type)) return type
      const mode = type > 0 ? 1 : type < 0 ? -1 : 0
      const i = findIndex(target, items, mode)
      return i === -1 ? err('#N/A') : i + 1
    },
  },
  XLOOKUP: {
    min: 3,
    max: 6,
    call: (args, ctx) => {
      const target = ctx.scalar(args[0])
      if (isError(target)) return target
      const lookup = rangeArg(ctx, args[1])
      if (isError(lookup)) return lookup
      const items = vector(lookup)
      if (isError(items)) return err('#VALUE!')
      const ret = rangeArg(ctx, args[2])
      if (isError(ret)) return ret
      const matchMode = num(ctx, args[4], 0)
      const searchMode = num(ctx, args[5], 1)
      const e = firstError(matchMode, searchMode)
      if (e) return e

      const order = Array.from({ length: items.length }, (_, i) => i)
      if ((searchMode as number) < 0) order.reverse()
      const same = matcher(target, matchMode === 2)
      let hit = order.find((i) => same(items[i])) ?? -1
      // -1：找不到就取比它小的最大值；1：比它大的最小值
      if (hit === -1 && (matchMode === -1 || matchMode === 1)) {
        for (const i of order) {
          const d = distance(items[i], target)
          if (d === null || d * matchMode < 0) continue
          if (hit === -1 || (distance(items[i], items[hit] as Comparable) ?? 0) * matchMode < 0) hit = i
        }
      }
      if (hit === -1) return isMissing(args[3]) ? err('#N/A') : ctx.evaluate(args[3])
      // 查閱範圍是一欄 → 回傳傳回範圍的第 hit 列（可能是一整列）
      if (lookup.cols === 1) {
        if (hit >= ret.rows) return err('#VALUE!')
        return ret.cols === 1 ? ret.at(hit, 0) : rangeOf(1, ret.cols, (_, j) => ret.at(hit, j))
      }
      if (hit >= ret.cols) return err('#VALUE!')
      return ret.rows === 1 ? ret.at(0, hit) : rangeOf(ret.rows, 1, (i) => ret.at(i, hit))
    },
  },
  ROWS: { min: 1, max: 1, call: (args, ctx) => asRange(ctx.evaluate(args[0])).rows },
  COLUMNS: { min: 1, max: 1, call: (args, ctx) => asRange(ctx.evaluate(args[0])).cols },
  ROW: placeOf('r'),
  COLUMN: placeOf('c'),

  // ---- 文字 ----
  LEN: unaryText((s) => [...s].length),
  UPPER: unaryText((s) => s.toUpperCase()),
  LOWER: unaryText((s) => s.toLowerCase()),
  PROPER: unaryText((s) => s.toLowerCase().replace(/(^|[^A-Za-z])([a-z])/g, (_, p, ch) => p + ch.toUpperCase())),
  /** TRIM：去掉頭尾空白，中間連續空白縮成一個（Excel 的 TRIM 與 JavaScript 的 trim 不同） */
  TRIM: unaryText((s) => s.replace(/ +/g, ' ').trim()),
  VALUE: {
    min: 1,
    max: 1,
    call: (args, ctx) => {
      const v = ctx.scalar(args[0])
      return typeof v === 'boolean' ? err('#VALUE!') : toNumber(v)
    },
  },
  LEFT: sliceText((s, n) => [...s].slice(0, n).join('')),
  RIGHT: sliceText((s, n) => (n === 0 ? '' : [...s].slice(-n).join(''))),
  MID: {
    min: 3,
    max: 3,
    call: (args, ctx) => {
      const s = text(ctx, args[0])
      const start = num(ctx, args[1])
      const n = num(ctx, args[2])
      const e = firstError(s, start, n)
      if (e) return e
      if ((start as number) < 1 || (n as number) < 0) return err('#VALUE!')
      const st = Math.trunc(start as number) - 1
      return [...(s as string)].slice(st, st + Math.trunc(n as number)).join('')
    },
  },
  REPT: {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const s = text(ctx, args[0])
      const n = num(ctx, args[1])
      const e = firstError(s, n)
      if (e) return e
      const times = Math.trunc(n as number)
      // ⚠️ 原本沒有上限：=REPT("8",123456789) 會把分頁的記憶體用完
      if (times < 0 || (s as string).length * times > MAX_TEXT) return err('#VALUE!')
      return (s as string).repeat(times)
    },
  },
  CONCATENATE: {
    min: 1,
    call: (args, ctx) => {
      let out = ''
      for (const a of args) {
        const s = text(ctx, a)
        if (isError(s)) return s
        out += s
      }
      return out
    },
  },
  /** CONCAT 與 CONCATENATE 不同：可以吃整個範圍 */
  CONCAT: {
    min: 1,
    call: (args, ctx) => {
      let out = ''
      for (const a of args) {
        const v = ctx.evaluate(a)
        for (const item of isRange(v) ? rangeItems(v) : [v as Scalar]) {
          const s = toText(item)
          if (isError(s)) return s
          out += s
        }
      }
      return out
    },
  },
  TEXTJOIN: {
    min: 3,
    call: (args, ctx) => {
      const delim = text(ctx, args[0])
      const ignoreEmpty = bool(ctx, args[1], true)
      const e = firstError(delim, ignoreEmpty)
      if (e) return e
      const parts: string[] = []
      for (const a of args.slice(2)) {
        const v = ctx.evaluate(a)
        for (const item of isRange(v) ? rangeItems(v) : [v as Scalar]) {
          const s = toText(item)
          if (isError(s)) return s
          if (ignoreEmpty && s === '') continue
          parts.push(s)
        }
      }
      return parts.join(delim as string)
    },
  },
  SUBSTITUTE: {
    min: 3,
    max: 4,
    call: (args, ctx) => {
      const s = text(ctx, args[0])
      const from = text(ctx, args[1])
      const to = text(ctx, args[2])
      const e = firstError(s, from, to)
      if (e) return e
      if (from === '') return s
      if (isMissing(args[3])) return (s as string).split(from as string).join(to as string)
      const nth = num(ctx, args[3])
      if (isError(nth)) return nth
      if (nth < 1) return err('#VALUE!')
      let idx = -1
      for (let k = 0; k < Math.trunc(nth); k++) {
        idx = (s as string).indexOf(from as string, idx + 1)
        if (idx === -1) return s
      }
      return (s as string).slice(0, idx) + to + (s as string).slice(idx + (from as string).length)
    },
  },
  REPLACE: {
    min: 4,
    max: 4,
    call: (args, ctx) => {
      const s = text(ctx, args[0])
      const start = num(ctx, args[1])
      const n = num(ctx, args[2])
      const to = text(ctx, args[3])
      const e = firstError(s, start, n, to)
      if (e) return e
      if ((start as number) < 1 || (n as number) < 0) return err('#VALUE!')
      const chars = [...(s as string)]
      chars.splice(Math.trunc(start as number) - 1, Math.trunc(n as number), to as string)
      return chars.join('')
    },
  },
  FIND: findText(false),
  SEARCH: findText(true),
  EXACT: {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const a = text(ctx, args[0])
      const b = text(ctx, args[1])
      const e = firstError(a, b)
      return e ?? a === b
    },
  },
  TEXT: {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const v = ctx.scalar(args[0])
      const fmt = text(ctx, args[1])
      if (isError(fmt)) return fmt
      if (isError(v)) return v
      const n = toNumber(v)
      if (isError(n) || typeof v === 'boolean') return toText(v)
      // 日期格式（"yyyy-mm-dd"、"hh:mm"）：原本不支援，TEXT(TODAY(),"yyyy/mm/dd") 只會吐出數字
      if (isDateFormat(fmt)) {
        if (n < 0 || n >= MAX_SERIAL + 1) return err('#VALUE!')
        return formatSerial(n, fmt)
      }
      return formatNumber(n, fmt) ?? String(cleanNumber(n))
    },
  },

  // ---- 日期與時間（值是 Excel 日期序號，見 dates.ts） ----
  TODAY: { min: 0, max: 0, call: (_, { now }) => new Looked(todaySerial(now), DAY) },
  NOW: { min: 0, max: 0, call: (_, { now }) => new Looked(nowSerial(now), `${DAY} ${TIME}`) },
  DATE: {
    min: 3,
    max: 3,
    call: (args, ctx) => {
      const [y, m, d] = [num(ctx, args[0]), num(ctx, args[1]), num(ctx, args[2])]
      const e = firstError(y, m, d)
      if (e) return e
      return asDay(dateToSerial(y as number, m as number, d as number))
    },
  },
  TIME: {
    min: 3,
    max: 3,
    call: (args, ctx) => {
      const [h, m, s] = [num(ctx, args[0]), num(ctx, args[1]), num(ctx, args[2])]
      const e = firstError(h, m, s)
      if (e) return e
      if ((h as number) < 0 || (m as number) < 0 || (s as number) < 0) return err('#NUM!')
      return new Looked(timeToFraction(h as number, m as number, s as number), TIME)
    },
  },
  DATEVALUE: {
    min: 1,
    max: 1,
    call: (args, ctx) => {
      const t = text(ctx, args[0])
      if (isError(t)) return t
      const date = readDate(half(t))
      return date ? new Looked(Math.floor(date.n), DAY) : err('#VALUE!')
    },
  },
  TIMEVALUE: {
    min: 1,
    max: 1,
    call: (args, ctx) => {
      const t = text(ctx, args[0])
      if (isError(t)) return t
      const date = readDate(half(t))
      if (!date) return err('#VALUE!')
      // 不用減的：46266.27 減掉 46266 會多出一點尾巴，=TIMEVALUE("2026/9/1 6:30")*24 不是剛好 6.5
      const { hour, minute, second } = serialToParts(date.n)
      return new Looked(timeToFraction(hour, minute, second), TIME)
    },
  },
  YEAR: datePart((p) => p.year),
  MONTH: datePart((p) => p.month),
  DAY: datePart((p) => p.day),
  HOUR: datePart((p) => p.hour),
  MINUTE: datePart((p) => p.minute),
  SECOND: datePart((p) => p.second),
  WEEKDAY: {
    min: 1,
    max: 2,
    call: (args, ctx) => {
      const d = dateArg(ctx, args[0])
      const type = num(ctx, args[1], 1)
      const e = firstError(d, type)
      if (e) return e
      const w = serialToParts(d as number).weekday // 0 = 週日
      switch (type) {
        case 1: return w + 1 // 週日 = 1 … 週六 = 7
        case 2: return w === 0 ? 7 : w // 週一 = 1 … 週日 = 7
        case 3: return w === 0 ? 6 : w - 1 // 週一 = 0 … 週日 = 6
        default: return err('#NUM!')
      }
    },
  },
  WEEKNUM: {
    min: 1,
    max: 2,
    call: (args, ctx) => {
      const d = dateArg(ctx, args[0])
      const type = num(ctx, args[1], 1)
      const e = firstError(d, type)
      if (e) return e
      if (type !== 1 && type !== 2) return err('#NUM!')
      const p = serialToParts(d as number)
      const jan1 = dateToSerial(p.year, 1, 1)!
      const jan1Weekday = serialToParts(jan1).weekday
      // type 1：週日開始一週；type 2：週一開始
      const offset = type === 1 ? jan1Weekday : (jan1Weekday + 6) % 7
      return Math.floor((Math.floor(d as number) - jan1 + offset) / 7) + 1
    },
  },
  EDATE: monthsFrom(addMonths),
  EOMONTH: monthsFrom(endOfMonth),
  DAYS: {
    min: 2,
    max: 2,
    call: (args, ctx) => {
      const end = dateArg(ctx, args[0])
      const start = dateArg(ctx, args[1])
      const e = firstError(end, start)
      if (e) return e
      return Math.floor(end as number) - Math.floor(start as number)
    },
  },
  DATEDIF: {
    min: 3,
    max: 3,
    call: (args, ctx) => {
      const start = dateArg(ctx, args[0])
      const end = dateArg(ctx, args[1])
      const unit = text(ctx, args[2])
      const e = firstError(start, end, unit)
      if (e) return e
      const a = Math.floor(start as number)
      const b = Math.floor(end as number)
      if (a > b) return err('#NUM!')
      const pa = serialToParts(a)
      const pb = serialToParts(b)
      // 完整的月數：日還沒到就少算一個月
      let months = (pb.year - pa.year) * 12 + (pb.month - pa.month)
      if (pb.day < pa.day) months -= 1
      switch ((unit as string).toUpperCase()) {
        case 'Y': return Math.floor(months / 12)
        case 'M': return months
        case 'D': return b - a
        case 'YM': return months % 12
        case 'MD': {
          if (pb.day >= pa.day) return pb.day - pa.day
          // 借上個月的天數
          const prevMonthEnd = endOfMonth(b, -1)!
          return serialToParts(prevMonthEnd).day - pa.day + pb.day
        }
        case 'YD': {
          // 把起日搬到終日那一年（或前一年）後相差的天數
          let anniversary = dateToSerial(pb.year, pa.month, pa.day)!
          if (anniversary > b) anniversary = dateToSerial(pb.year - 1, pa.month, pa.day)!
          return b - anniversary
        }
        default:
          return err('#NUM!')
      }
    },
  },
  NETWORKDAYS: {
    min: 2,
    max: 3,
    call: (args, ctx) => {
      const start = dateArg(ctx, args[0])
      const end = dateArg(ctx, args[1])
      const holidays = holidayArg(ctx, args[2])
      const e = firstError(start, end, holidays)
      if (e) return e
      let a = Math.floor(start as number)
      let b = Math.floor(end as number)
      const sign = a <= b ? 1 : -1
      if (sign < 0) [a, b] = [b, a]
      let count = 0
      for (let d = a; d <= b; d++) if (isWorkday(d, holidays as Set<number>)) count++
      return sign * count
    },
  },
  WORKDAY: {
    min: 2,
    max: 3,
    call: (args, ctx) => {
      const from = ctx.scalar(args[0])
      const start = serialIn(from)
      const days = num(ctx, args[1])
      const holidays = holidayArg(ctx, args[2])
      const e = firstError(start, days, holidays)
      if (e) return e
      let d = Math.floor(start as number)
      let left = Math.trunc(days as number)
      const step = left >= 0 ? 1 : -1
      while (left !== 0) {
        d += step
        if (d < 1 || d > MAX_SERIAL) return err('#NUM!')
        if (isWorkday(d, holidays as Set<number>)) left -= step
      }
      return asDay(d, from)
    },
  },

  // ---- 資訊 ----
  ISBLANK: isFn((v) => v === BLANK),
  ISNUMBER: isFn((v) => numberIn(v) !== null),
  ISTEXT: isFn((v) => typeof v === 'string'),
  ISNONTEXT: isFn((v) => typeof v !== 'string'),
  ISLOGICAL: isFn((v) => typeof v === 'boolean'),
  ISERROR: isFn(isError),
  ISERR: isFn((v) => isError(v) && v.code !== '#N/A'),
  ISNA: isFn((v) => isError(v) && v.code === '#N/A'),
  NA: { min: 0, max: 0, call: () => err('#N/A') },
}

function logical(fn: (vs: boolean[]) => boolean): FunctionDef {
  return {
    min: 1,
    call: (args, ctx) => {
      const vs: boolean[] = []
      for (const arg of args) {
        if (arg.type === 'missing') continue
        const v = ctx.evaluate(arg)
        if (isRange(v)) {
          // 範圍裡的文字與空白略過
          for (const item of rangeItems(v)) {
            if (isError(item)) return item
            const n = numberIn(item)
            if (typeof item === 'boolean') vs.push(item)
            else if (n !== null) vs.push(n !== 0)
          }
        } else {
          const b = toBoolean(v)
          if (isError(b)) return b
          vs.push(b)
        }
      }
      return vs.length ? fn(vs) : err('#VALUE!')
    },
  }
}

function sliceText(fn: (s: string, n: number) => string): FunctionDef {
  return {
    min: 1,
    max: 2,
    call: (args, ctx) => {
      const s = text(ctx, args[0])
      const n = num(ctx, args[1], 1)
      const e = firstError(s, n)
      if (e) return e
      if ((n as number) < 0) return err('#VALUE!')
      return fn(s as string, Math.trunc(n as number))
    },
  }
}

/** FIND 分大小寫、不支援萬用字元；SEARCH 不分大小寫、支援萬用字元 */
function findText(insensitive: boolean): FunctionDef {
  return {
    min: 2,
    max: 3,
    call: (args, ctx) => {
      const needle = text(ctx, args[0])
      const hay = text(ctx, args[1])
      const start = num(ctx, args[2], 1)
      const e = firstError(needle, hay, start)
      if (e) return e
      const st = Math.trunc(start as number)
      if (st < 1 || st > (hay as string).length + 1) return err('#VALUE!')
      if (!insensitive) {
        const i = (hay as string).indexOf(needle as string, st - 1)
        return i === -1 ? err('#VALUE!') : i + 1
      }
      const source = hasWildcard(needle as string)
        ? wildcardRegExp(needle as string).source.slice(1, -1)
        : escapeRegExp(needle as string)
      const re = new RegExp(source, 'i')
      const m = re.exec((hay as string).slice(st - 1))
      return m ? m.index + st : err('#VALUE!')
    },
  }
}
