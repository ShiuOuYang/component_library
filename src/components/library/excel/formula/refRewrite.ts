/**
 * 公式參照改寫
 *
 * Excel 在三種情況下會改寫公式裡的參照，而原本的編輯器一種都沒做：
 *
 *   1. 複製貼上 / 填充控點 —— 相對參照跟著位移
 *        B1 的 =A1*2 往下拉到 B2 → =A2*2
 *        $A$1 是絕對參照，不動；$A1 / A$1 只固定有 $ 的那一邊
 *
 *   2. 插入列欄 —— 插入點之後的參照（含絕對參照）往後推
 *        在第 1 列上方插入一列，A3 的 =A1+A2 → A4 的 =A2+A3
 *        ⚠️ 原本只搬動儲存格的 key、公式字串原封不動，於是
 *           =A1+A2 從 30 默默變成 10（已在真實瀏覽器重現）
 *
 *   3. 刪除列欄 —— 指向被刪除位置的參照變成 #REF!，之後的往前拉，
 *      範圍則是收縮：刪掉 SUM(A1:A10) 中間的第 3 列 → SUM(A1:A9)
 *
 * 實作採「掃描器」而不是一條大正規式直接 replace：
 *   - 字串常值裡的 "A1" 不能被改寫
 *   - LOG10( / ATAN2( 這種「字母+數字+左括號」是函式名，不是參照
 *   - Sheet2!A1 是別張表的參照，插入本表的列不該動到它
 *
 * 跨工作表（第七批補上）：
 *   - 在 Sheet1 插入 / 刪除列欄時，**別張表**裡指向 Sheet1 的參照（=Sheet1!A5）也要跟著動
 *     —— 原本只改寫本表，別張表的彙總公式默默指到錯的格子
 *   - 工作表改名：所有 =舊名!A1 改成 =新名!A1（原本改名後全部變成找不到工作表）
 *   - 刪除工作表：指向它的參照變成 #REF!
 *
 * 剪下、貼上是搬過去：搬走的公式不變，指向那幾格的跟著過去（見 moveInFormula）。
 * ⚠️ 原本當成複製：B1 的 =A1*2 剪下貼到 C5 變成 =B5*2；別的公式還指著已經空掉的 B1，結果是 0
 *
 * 整欄 A:C、整列 1:3 也是參照。
 * ⚠️ 原本只認得有欄也有列的：=SUM(A:A) 往右填滿還是加 A 欄、在前面插入一欄就加到別的欄；
 *    =SUM(一月!A:A) 在工作表改名之後變成 #REF!
 */
import { colName, type CellRange } from './cellRef'

/** 參照的一個端點。整欄（A:C）沒有列、整列（1:3）沒有欄，是 null */
export interface RefPoint {
  r: number | null
  c: number | null
  /** 欄是否為絕對（$A） */
  cAbs: boolean
  /** 列是否為絕對（A$1） */
  rAbs: boolean
}

/** 一個參照：單格或範圍（整欄、整列一定是範圍） */
export interface ParsedRef {
  start: RefPoint
  end?: RefPoint
  /** 前面有 `Sheet!`，指向別張工作表 */
  external: boolean
  /** 工作表前綴的名稱（去掉引號）；沒有前綴時為 null */
  sheet: string | null
}

/** 工作表前綴也換掉：sheet 是名稱（不含引號），null 是不用寫前綴；ref 沒有給的照原樣 */
interface Rewritten {
  sheet: string | null
  ref?: string
}

/**
 * 回傳字串 = 取代成該字串（只取代參照本身，工作表前綴照原樣）；回傳 null = 維持原樣。
 * 回傳 '#REF!' 時連同工作表前綴一起換掉（Sheet2!#REF! 不是合法的公式）。
 * at 是參照本身（不含工作表前綴）在公式的第幾個字，length 是幾個字。
 */
type RefMapper = (ref: ParsedRef, at: number, length: number) => string | null | Rewritten

/** Excel 的欄數上限（XFD）與列數上限 */
const MAX_COL = 16384
const MAX_ROW = 1048576

function colIndex(letters: string): number {
  let n = 0
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n
}

/** 欄、列沒有寫的是空字串 */
function point(cAbs: string, col: string, rAbs: string, row: string): RefPoint {
  return { c: col ? colIndex(col) : null, r: row ? parseInt(row, 10) : null, cAbs: cAbs === '$', rAbs: rAbs === '$' }
}

/** 參照的三種寫法，和怎麼拆成兩端 */
const FORMS: [RegExp, (m: RegExpExecArray) => Pick<ParsedRef, 'start' | 'end'>][] = [
  // A1、A1:B3
  [
    /(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?::(\$?)([A-Za-z]{1,3})(\$?)(\d+))?/y,
    (m) => ({ start: point(m[1], m[2], m[3], m[4]), end: m[6] ? point(m[5], m[6], m[7], m[8]) : undefined }),
  ],
  // A:C
  [/(\$?)([A-Za-z]{1,3}):(\$?)([A-Za-z]{1,3})/y, (m) => ({ start: point(m[1], m[2], '', ''), end: point(m[3], m[4], '', '') })],
  // 1:3
  [/(\$?)(\d+):(\$?)(\d+)/y, (m) => ({ start: point('', '', m[1], m[2]), end: point('', '', m[3], m[4]) })],
]

/** 無引號的工作表前綴（與 parser 的 UNQUOTED_SHEET 相同） */
const UNQUOTED_SHEET_AT = /([A-Za-z_\u00C0-\uFFFF][A-Za-z0-9_.\u00C0-\uFFFF]*)!/y
const PLAIN_SHEET_NAME = /^[A-Za-z_\u00C0-\uFFFF][A-Za-z0-9_.\u00C0-\uFFFF]*$/
/** 看起來像儲存格位址的名稱（AB12，和另一種寫法的 R1C1、R、C）不加引號會被當成參照 */
const LOOKS_LIKE_CELL = /^(?:[A-Z]{1,3}\d+|R\d*(?:C\d*)?|C)$/i

/** 工作表名稱寫進公式時的樣子：需要時加引號，單引號寫成兩個 */
export function quoteSheetName(name: string): string {
  if (PLAIN_SHEET_NAME.test(name) && !LOOKS_LIKE_CELL.test(name)) return name
  return `'${name.replace(/'/g, "''")}'`
}

/** Excel 的工作表名稱不分大小寫 */
export function sameSheet(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase()
}

/** 參照前一個字元若是這些，代表它屬於別的識別字（例如 X_A1、1E5） */
const IDENT_BEFORE = /[A-Za-z0-9_.$]/
/** 參照後一個字元若是這些，代表它其實是函式名或更長的識別字（LOG10(、A1B） */
const IDENT_AFTER = /[A-Za-z0-9_(]/

/** 把一個端點寫回文字；座標超出範圍時回傳 null */
export function formatPoint({ r, c, rAbs, cAbs }: RefPoint): string | null {
  if ((r !== null && (r < 1 || r > MAX_ROW)) || (c !== null && (c < 1 || c > MAX_COL))) return null
  return (c === null ? '' : `${cAbs ? '$' : ''}${colName(c)}`) + (r === null ? '' : `${rAbs ? '$' : ''}${r}`)
}

/** 把一個參照寫回文字；任一端點無效時回傳 '#REF!' */
export function formatRef(ref: ParsedRef): string {
  const a = formatPoint(ref.start)
  if (a === null) return '#REF!'
  if (!ref.end) return a
  const b = formatPoint(ref.end)
  if (b === null) return '#REF!'
  return `${a}:${b}`
}

/** 從 i 讀一個參照，不含工作表前綴；讀不到回傳 null */
function readRef(formula: string, i: number): (Pick<ParsedRef, 'start' | 'end'> & { length: number }) | null {
  for (const [form, ends] of FORMS) {
    form.lastIndex = i
    const m = form.exec(formula)
    if (m && !IDENT_AFTER.test(formula[i + m[0].length] ?? '')) return { ...ends(m), length: m[0].length }
  }
  return null
}

/** 從 i 讀一個工作表前綴（'My Sheet'! 或 Sheet2!）；讀不到回傳 null */
function readSheetPrefix(formula: string, i: number): { name: string; length: number } | null {
  if (formula[i] === "'") {
    let j = i + 1
    let name = ''
    while (j < formula.length) {
      if (formula[j] === "'") {
        if (formula[j + 1] === "'") { name += "'"; j += 2; continue }
        break
      }
      name += formula[j++]
    }
    if (formula[j] !== "'" || formula[j + 1] !== '!') return null
    return { name, length: j + 2 - i }
  }
  UNQUOTED_SHEET_AT.lastIndex = i
  const m = UNQUOTED_SHEET_AT.exec(formula)
  return m ? { name: m[1], length: m[0].length } : null
}

/**
 * 掃描公式中的每一個參照，交給 mapper 決定要不要改寫。
 * 字串常值（"..."，含 "" 跳脫）原樣保留。
 */
export function mapRefs(formula: string, mapper: RefMapper): string {
  let out = ''
  let i = 0
  while (i < formula.length) {
    const ch = formula[i]

    // 字串常值：整段照抄
    if (ch === '"') {
      let j = i + 1
      while (j < formula.length) {
        if (formula[j] === '"') {
          if (formula[j + 1] === '"') { j += 2; continue }
          break
        }
        j++
      }
      out += formula.slice(i, j + 1)
      i = j + 1
      continue
    }

    const prev = i > 0 ? formula[i - 1] : ''
    if (!IDENT_BEFORE.test(prev)) {
      // 先看是不是「工作表前綴 + 參照」：Sheet2!A1、'My Sheet'!A1:B3
      const prefix = readSheetPrefix(formula, i)
      const at = i + (prefix?.length ?? 0)
      const found = readRef(formula, at)
      if (found) {
        const { start, end, length } = found
        const next = mapper({ start, end, external: !!prefix, sheet: prefix?.name ?? null }, at, length)
        const { sheet, ref = formula.slice(at, at + length) } = typeof next === 'string' ? { ref: next } : (next ?? {})
        if (ref !== '#REF!') out += sheet === undefined ? formula.slice(i, at) : sheet === null ? '' : `${quoteSheetName(sheet)}!`
        out += ref
        i = at + length
        continue
      }
    }

    out += ch
    i++
  }
  return out
}

/**
 * 複製貼上 / 填充：相對參照依位移量平移，絕對參照不動。
 * 平移後超出工作表（例如 A1 往上移）的參照變成 #REF!，與 Excel 相同。
 */
export function shiftFormula(formula: string, dr: number, dc: number): string {
  if (dr === 0 && dc === 0) return formula
  const move = (p: RefPoint): RefPoint => ({
    ...p,
    r: p.rAbs || p.r === null ? p.r : p.r + dr,
    c: p.cAbs || p.c === null ? p.c : p.c + dc,
  })
  return mapRefs(formula, (ref) =>
    formatRef({ ...ref, start: move(ref.start), end: ref.end && move(ref.end) })
  )
}

/** 插入 / 刪除列欄的描述 */
export interface StructuralChange {
  axis: 'row' | 'col'
  /** 1-based 起點 */
  at: number
  /** 正數 = 在 at 之前插入幾列（欄）；負數 = 從 at 開始刪除幾列（欄） */
  count: number
}

/** 單一座標在結構變動後的新位置；被刪掉時回傳 null */
export function adjustIndex(idx: number, change: StructuralChange): number | null {
  const { at, count } = change
  if (count > 0) return idx >= at ? idx + count : idx
  const n = -count
  const last = at + n - 1
  if (idx < at) return idx
  if (idx > last) return idx - n
  return null
}

/** 一段（第 lo 到第 hi 列、欄）在結構變動後的新位置：插在中間的撐大，刪掉一部分的收縮；整段被刪掉時回傳 null */
export function adjustSpan(lo: number, hi: number, change: StructuralChange): [number, number] | null {
  const { at, count } = change
  if (count > 0) return [adjustIndex(lo, change)!, adjustIndex(hi, change)!]
  const last = at - count - 1
  if (lo >= at && hi <= last) return null
  return [lo > last ? lo + count : Math.min(lo, at), hi > last ? hi + count : Math.min(hi, at - 1)]
}

/** 一塊範圍在結構變動後的新位置；整塊被刪掉時回傳 null。整欄的 re、整列的 ce 是 Infinity，之後還是整欄、整列 */
export function adjustRange(range: CellRange, change: StructuralChange): CellRange | null {
  const [first, last] = change.axis === 'row' ? (['rs', 're'] as const) : (['cs', 'ce'] as const)
  if (range[last] === Infinity) return range
  const span = adjustSpan(range[first], range[last], change)
  return span && { ...range, [first]: span[0], [last]: span[1] }
}

/**
 * 插入 / 刪除列欄後改寫公式。
 *
 * 與複製貼上不同，這裡**絕對參照也要跟著動** —— $A$5 指的是「那一格」，
 * 那一格被推到第 6 列，參照就該變 $A$6（Excel 行為）。
 *
 * 範圍的處理：
 *   - 插入在範圍中間 → 範圍撐大（A1:A10 在第 5 列插入 → A1:A11）
 *   - 刪除範圍的一部分 → 範圍收縮（A1:A10 刪第 3 列 → A1:A9）
 *   - 刪除整個範圍 → #REF!
 */
/**
 * 公式所在的表與發生插入 / 刪除的表。
 * 不給時視為「同一張表」：沒有前綴的參照受影響、有前綴的不受影響（原本的行為）。
 */
export interface ChangeScope {
  /** 發生插入 / 刪除的工作表名稱 */
  changedSheet: string
  /** 這條公式所在的工作表名稱 */
  formulaSheet: string
}

export function adjustFormulaForChange(formula: string, change: StructuralChange, scope?: ChangeScope): string {
  const key = change.axis === 'row' ? 'r' : 'c'

  /** 這個參照指到的表是不是發生變動的那張 */
  const affected = (ref: ParsedRef): boolean => {
    if (!scope) return ref.sheet === null
    return sameSheet(ref.sheet ?? scope.formulaSheet, scope.changedSheet)
  }

  return mapRefs(formula, (ref) => {
    // 別張工作表的參照不受那張表的插入刪除影響
    if (!affected(ref)) return null
    const from = ref.start[key]
    const to = ref.end ? ref.end[key] : from
    // 整欄不受插入、刪除列的影響
    if (from === null || to === null) return null

    if (!ref.end) {
      const moved = adjustIndex(from, change)
      if (moved === null) return '#REF!'
      if (moved === from) return null
      return formatRef({ ...ref, start: { ...ref.start, [key]: moved } })
    }

    // 範圍：先把兩端排成小到大
    const lo = Math.min(from, to)
    const hi = Math.max(from, to)
    const span = adjustSpan(lo, hi, change)
    // 整個範圍都被刪掉
    if (!span) return '#REF!'
    return span[0] === lo && span[1] === hi ? null : formatRef(withSpan(ref, key, span))
  })
}

/** 範圍換成從第幾列（欄）到第幾列（欄）；反著寫的（B9:A1）還是反著 */
function withSpan(ref: ParsedRef, key: 'r' | 'c', [lo, hi]: [number, number]): ParsedRef {
  const { start, end = start } = ref
  const [first, last] = start[key]! <= end[key]! ? [lo, hi] : [hi, lo]
  return { ...ref, start: { ...start, [key]: first }, end: { ...end, [key]: last } }
}

/** 剪下、貼上：一塊格子搬到別的地方 */
export interface Move {
  /** 原本在哪一張工作表、搬到哪一張 */
  from: string
  to: string
  /** 搬的是哪一塊。整欄的 re、整列的 ce 是 Infinity */
  range: CellRange
  /** 往下幾列、往右幾欄 */
  dr: number
  dc: number
  /** 原本那張工作表的這一塊是空的；一起搬走的也算空的 */
  free: (range: CellRange) => boolean
}

/** 從第幾列（欄）到第幾列（欄），小的在前面；整欄（列）的沒有寫 */
const spanOf = (a: number | null, b: number | null): [number, number] => (a === null || b === null ? [1, Infinity] : [Math.min(a, b), Math.max(a, b)])

/**
 * 範圍只有一部分搬走，搬走的包含頭或尾：撐開到還包含它。不用變的、中間有別的資料的是 null
 *
 * @param span 範圍從哪裡到哪裡
 * @param moved 搬走的從哪裡到哪裡
 * @param by 搬了多遠
 * @param free 這一段是空的（緊接著的，中間沒有東西，也算）
 */
function stretched([lo, hi]: [number, number], [first, last]: [number, number], by: number, free: (first: number, last: number) => boolean): [number, number] | null {
  const [a, b] = [Math.max(lo, first), Math.min(hi, last)]
  if (a > b || (a > lo && b < hi)) return null
  const next: [number, number] = [Math.min(lo, a + by), Math.max(hi, b + by)]
  if (next[0] === lo && next[1] === hi) return null
  const gap = by > 0 ? ([hi + 1, a + by - 1] as const) : ([b + by + 1, lo - 1] as const)
  return free(...gap) ? next : null
}

/** 參照搬到哪裡：整個跟著過去的（sheet 是到哪一張），或是範圍撐開。不用改的是 null */
function movedRef(ref: ParsedRef, { from, to, range: { rs, re, cs, ce }, dr, dc, free }: Move): { ref: ParsedRef; sheet: string } | null {
  const { start, end = start } = ref
  const [rows, cols] = [spanOf(start.r, end.r), spanOf(start.c, end.c)]
  const [allRows, allCols] = [rs <= rows[0] && rows[1] <= re, cs <= cols[0] && cols[1] <= ce]
  if (allRows && allCols) {
    const shift = (p: RefPoint): RefPoint => ({ ...p, r: p.r === null ? null : p.r + dr, c: p.c === null ? null : p.c + dc })
    return { ref: { ...ref, start: shift(start), end: ref.end && shift(ref.end) }, sheet: to }
  }
  if (!sameSheet(from, to)) return null

  const grown = (key: 'r' | 'c', next: [number, number] | null) => next && { ref: withSpan(ref, key, next), sheet: from }
  if (allCols && !dc) return grown('r', stretched(rows, [rs, re], dr, (first, last) => free({ rs: first, re: last, cs: cols[0], ce: cols[1] })))
  if (allRows && !dr) return grown('c', stretched(cols, [cs, ce], dc, (first, last) => free({ rs: rows[0], re: rows[1], cs: first, ce: last })))
  return null
}

/**
 * 剪下、貼上之後改寫公式：指向搬走那幾格的跟著過去（絕對參照也是），其他的不變。
 *
 * 範圍只有一部分搬走時，搬走的包含頭或尾、還在同一欄（列）的，範圍跟著撐開；其他的不變。Excel 也是，除了：
 *   - Excel 也會縮小：=SUM(A2:D2) 的 A2 搬到 C2 變成 =SUM(B2:D2)，之後在 A2 打的就沒有加進去。這裡不縮小
 *   - 中間有別的資料時，這裡不撐開：=SUM(A1:A10) 寫在 A11，A10 搬到 A20 的話會把自己也加進去
 *
 * @param was 這條公式原本在哪一張工作表
 * @param now 現在在哪一張。跟著搬到別張的，指向原本那張的要寫上名稱
 */
export function moveInFormula(formula: string, move: Move, was: string, now = was): string {
  return mapRefs(formula, (ref) => {
    const at = ref.sheet ?? was
    const moved = sameSheet(at, move.from) ? movedRef(ref, move) : null
    if (!moved && ref.sheet !== null) return null
    const sheet = moved?.sheet ?? at
    return { sheet: ref.sheet === null && sameSheet(sheet, now) ? null : sheet, ref: moved ? formatRef(moved.ref) : undefined }
  })
}

/** 工作表改名：把指向 oldName 的前綴改成 newName（不分大小寫；必要時加引號） */
export function renameSheetInFormula(formula: string, oldName: string, newName: string): string {
  return mapRefs(formula, ({ sheet }) => (sheet !== null && sameSheet(sheet, oldName) ? { sheet: newName } : null))
}

/** 刪除工作表：指向它的參照變成 #REF!（與 Excel 相同） */
export function removeSheetFromFormula(formula: string, removedName: string): string {
  return mapRefs(formula, (ref) => (ref.sheet !== null && sameSheet(ref.sheet, removedName) ? '#REF!' : null))
}
