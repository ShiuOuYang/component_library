/**
 * 公式寫進 .xlsx 檔案的樣子
 *
 * Excel 打開檔案會自己再算一次。照這裡打的原樣寫進去，有些會變成別的：
 *
 *   - 2010 年以後才有的函式，檔案裡要寫成 _xlfn.IFS，不然是 #NAME?（見 excelNames）
 *   - 手打的 2026/2/1、1,234 在檔案裡是數字加上格式，接成文字變成 46054、1234（見 excelValues）
 *
 * 只換掉需要換的那幾段，其他的（空白、$、括號）照打的。
 */
import { cellRef, resolveRange } from './cellRef'
import { dateKind, serialToParts } from './dates'
import { parseFormula, type Node, type Span } from './parser'
import { mapRefs } from './refRewrite'
import { isLongCode, readTyped } from './typed'

type RefNode = Extract<Node, { type: 'ref' }>
type CallNode = Extract<Node, { type: 'call' }>

/** 從 from 到 to 之前換成 text；from、to 一樣的是插進去 */
type Edit = Span & { text: string }

/** 從後面往前換，前面的位置才不會跑掉 */
const applied = (formula: string, edits: Edit[]): string =>
  edits.sort((a, b) => b.from - a.from).reduce((out, { from, to, text }) => out.slice(0, from) + text + out.slice(to), formula)

function eachNode(node: Node, visit: (node: Node) => void): void {
  visit(node)
  if (node.type === 'call') node.args.forEach((arg) => eachNode(arg, visit))
  else if (node.type === 'binary') [node.left, node.right].forEach((side) => eachNode(side, visit))
  else if (node.type === 'unary' || node.type === 'percent') eachNode(node.operand, visit)
}

/** 第幾個引數（從 0 開始）是條件 */
const CRITERIA: Record<string, (i: number) => boolean> = {
  COUNTIF: (i) => i === 1,
  SUMIF: (i) => i === 1,
  AVERAGEIF: (i) => i === 1,
  COUNTIFS: (i) => i % 2 === 1,
  SUMIFS: (i) => i > 0 && i % 2 === 0,
  AVERAGEIFS: (i) => i > 0 && i % 2 === 0,
  MAXIFS: (i) => i > 0 && i % 2 === 0,
  MINIFS: (i) => i > 0 && i % 2 === 0,
}

// ---------------------------------------------------------------------------
// Excel 才認得的寫法
// ---------------------------------------------------------------------------

/** 這個編輯器的別名：Excel 只有 AVERAGE */
const ALIASES: Record<string, string> = { AVG: 'AVERAGE' }

/** 這裡可以省略、Excel 一定要寫的第二個引數。少了的話，Excel 打開時說檔案有問題 */
const SECOND: Record<string, string> = { CEILING: '1', FLOOR: '1', ROUND: '0', ROUNDUP: '0', ROUNDDOWN: '0', IF: 'FALSE' }

/** Excel 2010 以後的函式。這個引擎沒有的也在裡面：寫進檔案，Excel 打開就會算 */
const NEWER = new Set(
  (
    'ACOT ACOTH AGGREGATE ANCHORARRAY ARABIC ARRAYTOTEXT BASE BETA.DIST BETA.INV BINOM.DIST BINOM.DIST.RANGE BINOM.INV BITAND BITLSHIFT BITOR BITRSHIFT BITXOR BYCOL BYROW ' +
    'CEILING.MATH CEILING.PRECISE CHISQ.DIST CHISQ.DIST.RT CHISQ.INV CHISQ.INV.RT CHISQ.TEST CHOOSECOLS CHOOSEROWS COMBINA CONCAT CONFIDENCE.NORM CONFIDENCE.T COT COTH COVARIANCE.P COVARIANCE.S CSC CSCH ' +
    'DAYS DECIMAL DROP ERF.PRECISE ERFC.PRECISE EXPAND EXPON.DIST F.DIST F.DIST.RT F.INV F.INV.RT F.TEST FILTER FILTERXML FLOOR.MATH FLOOR.PRECISE FORECAST.ETS FORECAST.ETS.CONFINT FORECAST.ETS.SEASONALITY ' +
    'FORECAST.ETS.STAT FORECAST.LINEAR FORMULATEXT GAMMA GAMMA.DIST GAMMA.INV GAMMALN.PRECISE GAUSS HSTACK HYPGEOM.DIST IFNA IFS IMAGE IMCOSH IMCOT IMCSC IMCSCH IMSEC IMSECH IMSINH IMTAN ISFORMULA ISOWEEKNUM ' +
    'LAMBDA LET LOGNORM.DIST LOGNORM.INV MAKEARRAY MAP MAXIFS MINIFS MODE.MULT MODE.SNGL MUNIT NEGBINOM.DIST NORM.DIST NORM.INV NORM.S.DIST NORM.S.INV NUMBERVALUE PDURATION PERCENTILE.EXC PERCENTILE.INC ' +
    'PERCENTRANK.EXC PERCENTRANK.INC PERMUTATIONA PHI POISSON.DIST QUARTILE.EXC QUARTILE.INC RANDARRAY RANK.AVG RANK.EQ REDUCE RRI SCAN SEC SECH SEQUENCE SHEET SHEETS SKEW.P SORT SORTBY STDEV.P STDEV.S SWITCH ' +
    'T.DIST T.DIST.2T T.DIST.RT T.INV T.INV.2T T.TEST TAKE TEXTAFTER TEXTBEFORE TEXTJOIN TEXTSPLIT TOCOL TOROW UNICHAR UNICODE UNIQUE VALUETOTEXT VAR.P VAR.S VSTACK WEBSERVICE WEIBULL.DIST WRAPCOLS WRAPROWS ' +
    'XLOOKUP XMATCH XOR Z.TEST'
  ).split(' ')
)

/** 檔案裡的函式名稱 */
function inFile(name: string): string {
  const known = ALIASES[name] ?? name
  if (!NEWER.has(known)) return known
  return `_xlfn.${known === 'FILTER' || known === 'SORT' ? '_xlws.' : ''}${known}`
}

export interface FileFacts {
  /** 有沒有這張工作表 */
  hasSheet: (name: string) => boolean
  /** 公式的這一段算出來是不是超過 15 位的條碼 */
  isLong: (part: string) => boolean
}

/**
 * 換成檔案裡的寫法：
 *   - 函式名稱、省略的引數
 *   - 工作表名稱需要引號的加上去（=Q1!A1 的 Q1 也是格子的位址）；指著沒有的工作表是 #REF!
 *   - =COUNTIF(A:A,A1) 的 A1 是 18 位的條碼：Excel 的條件把它當成數字，只比前 15 位。寫成 A1&"*" 才照文字比
 */
export function excelNames(formula: string, { hasSheet, isLong }: FileFacts): string {
  const edits: Edit[] = []
  const insert = (at: number, text: string) => edits.push({ from: at, to: at, text })
  eachNode(parseFormula(formula), (node) => {
    if (node.type !== 'call') return
    const { name, args, from, to } = node
    edits.push({ from, to: from + name.length, text: inFile(name) })
    if (args.length === 1 && SECOND[name]) insert(to - 1, `,${SECOND[name]}`)
    args.forEach((arg, i) => {
      if (!CRITERIA[name]?.(i)) return
      if (arg.type === 'string' && isLongCode(arg.value)) insert(arg.to - 1, '*')
      else if ((arg.type === 'ref' || arg.type === 'call') && isLong(formula.slice(arg.from, arg.to))) insert(arg.to, '&"*"')
    })
  })
  return mapRefs(applied(formula, edits), ({ sheet }) => (sheet === null ? null : hasSheet(sheet) ? { sheet } : '#REF!'))
}

// ---------------------------------------------------------------------------
// 手打的日期、數字當成文字用，或是跟文字比
// ---------------------------------------------------------------------------

/** 引數當成文字的函式；FIRST 的只有第一個是 */
const TEXTS = new Set('CONCAT CONCATENATE EXACT FIND REPLACE SEARCH SUBSTITUTE TEXTJOIN'.split(' '))
const FIRST = new Set('DATEVALUE LEFT LEN LOWER MID PROPER REPT RIGHT TIMEVALUE TRIM UPPER'.split(' '))
/** 算出來是文字的函式 */
const WORDS = new Set('CONCAT CONCATENATE LEFT LOWER MID PROPER REPLACE REPT RIGHT SUBSTITUTE TEXT TEXTJOIN TRIM UPPER'.split(' '))
/** 把一整塊接起來的函式 */
const JOINS = new Set(['CONCAT', 'TEXTJOIN'])
/** 第一個引數拿去找的函式 */
const LOOKUPS = new Set('HLOOKUP MATCH VLOOKUP XLOOKUP'.split(' '))

/** 第幾個引數原封不動傳回去：=IF(A1="","",A1)&"～" 的第三個當成文字用 */
const PASSED: Record<string, (i: number) => boolean> = {
  IF: (i) => i > 0,
  IFS: (i) => i % 2 === 1,
  IFERROR: () => true,
  IFNA: () => true,
  CHOOSE: (i) => i > 0,
  // 拿去比的那幾個不會問到這裡（見 visit）
  SWITCH: (i) => i > 0,
}

/** 公式裡的 "2026/3/1"、"1,234" 是多少：DATE(2026,3,1)、1234。一般的文字、"00123" 這種編號是空的 */
function amountIn(text: string): string {
  const typed = readTyped(text)
  if (!typed?.format || /^0+$/.test(typed.format)) return ''
  const { year, month, day, hour, minute, second } = serialToParts(typed.n)
  const kind = dateKind(typed.format)
  const time = `TIME(${hour},${minute},${second})`
  if (kind === 'day') return `DATE(${year},${month},${day})${typed.n % 1 ? `+${time}` : ''}`
  return kind === 'time' && typed.n < 1 ? time : String(typed.n)
}

/** 比是不是一樣的時候，這一邊是不是文字：跟 "05" 比、跟 LEFT(B1,2) 比，另一邊也要照文字。A1="" 是看有沒有內容，不算 */
function isWords(node: Node): boolean {
  if (node.type === 'string') return node.value !== '' && !amountIn(node.value)
  return node.type === 'binary' ? node.op === '&' : node.type === 'call' && WORDS.has(node.name)
}

/**
 * 換掉在 Excel 裡會變樣的：
 *   =A1&"～"        → =TEXT(A1,"yyyy/m/d")&"～"
 *   =A1<"2026/3/1"  → =A1<DATE(2026,3,1)（Excel 的文字永遠比數字大）
 *
 * `lookOf`：公式的這一段（一格、一個函式）照文字用的話要套什麼格式：2026/2/1 是 yyyy/m/d。當成文字也不會變樣的是空的
 */
export function excelValues(formula: string, lookOf: (part: string) => string): string {
  const edits: Edit[] = []

  const inText = (part: string, look: string) => `TEXT(${part},"${look.replace(/"/g, '""')}")`

  function wrap(node: RefNode | CallNode): void {
    const look = lookOf(formula.slice(node.from, node.to))
    const [before, after] = inText('\n', look).split('\n')
    if (look) edits.push({ from: node.from, to: node.from, text: before }, { from: node.to, to: node.to, text: after })
  }
  /** TEXTJOIN("、",TRUE,B2:B4)：一塊裡的每一格各有各的格式，一格一格寫 */
  function spread({ from, to }: RefNode): void {
    const part = formula.slice(from, to)
    const at = part.lastIndexOf('!') + 1
    const cells = resolveRange(part.slice(at).replace(/\$/g, '')).map(({ r, c }) => part.slice(0, at) + cellRef(r, c))
    // 一個函式最多 255 個引數
    if (cells.length > 200) return
    const looks = cells.map(lookOf)
    if (looks.some(Boolean)) edits.push({ from, to, text: cells.map((cell, i) => (looks[i] ? inText(cell, looks[i]) : cell)).join(',') })
  }
  /** 拿去比、拿去找的：文字寫成數字 */
  function compare(node: Node, asText: boolean): void {
    const amount = node.type === 'string' && amountIn(node.value)
    if (amount) edits.push({ from: node.from, to: node.to, text: amount })
    else visit(node, asText)
  }
  /** asText：這一段的結果當成文字用 */
  function visit(node: Node, asText: boolean): void {
    if (node.type === 'ref') {
      if (asText) wrap(node)
    } else if (node.type === 'unary' || node.type === 'percent') visit(node.operand, false)
    else if (node.type === 'binary') {
      const { op, left, right } = node
      const equal = op === '=' || op === '<>'
      if (/[<=>]/.test(op)) {
        compare(left, equal && isWords(right))
        compare(right, equal && isWords(left))
      } else [left, right].forEach((side) => visit(side, op === '&'))
    } else if (node.type === 'call') {
      const { name, args } = node
      const passed = PASSED[name]
      if (asText && !passed) wrap(node)
      args.forEach((arg, i) => {
        if (JOINS.has(name) && arg.type === 'ref' && arg.end) spread(arg)
        else if (LOOKUPS.has(name) && i === 0) compare(arg, false)
        else if (name === 'SWITCH' && i % 2 === 1 && i < args.length - 1) compare(arg, isWords(args[0]))
        else visit(arg, TEXTS.has(name) || (FIRST.has(name) && i === 0) || (asText && !!passed?.(i)))
      })
    }
  }

  visit(parseFormula(formula), false)
  return applied(formula, edits)
}
