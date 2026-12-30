/**
 * 打到一半的公式：哪裡放得下一個位址、用到哪些格子、F4、收下時補正。都是純函式。
 *
 * 打到一半的多半還不合語法，parser.ts 讀不了；這裡只認得出參照、字串、工作表名稱。
 */
import type { CellRange } from './cellRef'
import { parseFormula } from './parser'
import { mapRefs } from './refRewrite'

/** 全形的英數字、標點和半形的差多少 */
const WIDE = 0xfee0

/** 全形的換成半形、彎引號換成直的：開著中文輸入法打的括號、逗號、等號。一個字換一個字，位置不變 */
function half(text: string): string {
  return text.replace(/[\u201c\u201d\u3000\uff01-\uff5e]/g, (ch) => {
    if (ch === '\u3000') return ' '
    return ch < '\u3000' ? '"' : String.fromCharCode(ch.charCodeAt(0) - WIDE)
  })
}

/** 字串、有引號的工作表名稱 */
const QUOTED = /"[^"]*"|'[^']*'/g

/** 打的是公式。全形的等號也算 */
export const isFormula = (text: string): boolean => half(text.slice(0, 1)) === '='

/**
 * 第 start 到 end 個字（選起來的那一段；沒有選的話是游標）放不放得下一個格子的位址：
 * 前面是等號、左括號、逗號、運算子，後面沒有緊接著別的字。
 */
export function takesRef(text: string, start: number, end = start): boolean {
  if (!isFormula(text)) return false
  const formula = half(text)
  const before = formula.slice(0, start).replace(QUOTED, 'x')
  // 還有引號沒關起來：打的是字串
  return !/["']/.test(before) && /[=(,:+\-*/^&<>]\s*$/.test(before) && /^\s*([),:+\-*/^&<>=%]|$)/.test(formula.slice(end))
}

/** 公式用到的一塊 */
export interface UsedRef {
  /** 哪一張工作表；沒有寫的是 null */
  sheet: string | null
  /** 整欄、整列的另一頭是 Infinity */
  range: CellRange
  /** 第幾個（從 0 起算）；同一塊用了好幾次的算同一個 */
  nth: number
}

/** 公式用到哪些格子，照出現的順序 */
export function refsIn(text: string): UsedRef[] {
  const used = new Map<string, UsedRef>()
  const span = (a: number | null, b: number | null) => (a === null || b === null ? [1, Infinity] : [Math.min(a, b), Math.max(a, b)])
  if (isFormula(text)) {
    mapRefs(half(text), ({ sheet, start, end = start }) => {
      const [rs, re] = span(start.r, end.r)
      const [cs, ce] = span(start.c, end.c)
      const key = `${sheet?.toLowerCase() ?? ''}!${rs},${re},${cs},${ce}`
      if (!used.has(key)) used.set(key, { sheet, range: { rs, re, cs, ce }, nth: used.size })
      return null
    })
  }
  return [...used.values()]
}

/** 整段文字就是一個位址時，是哪一塊：B200、$B$2、A1:C20、B:B、2:5、'Q1 Data'!A1。不是的話是 null */
export function refOf(text: string): UsedRef | null {
  const address = half(text).trim()
  const [ref] = refsIn(`=${address}`)
  // 前後還有別的字就不是；也沒有第 0 列
  return ref && ref.range.rs > 0 && mapRefs(address, () => '#REF!') === '#REF!' ? ref : null
}

/** 欄、列有沒有固定（2 = 欄、1 = 列）的下一種：A1 → $A$1 → A$1 → $A1 → A1 */
const NEXT = [3, 2, 0, 1]

/**
 * F4：切換游標碰到的參照有沒有 $。範圍只換碰到的那一端；整欄、整列，或整段都選起來的，兩端一起換。
 * 傳回換好的公式，和接下來選起來的那一段（原本是游標的話，還是游標，在換掉的後面）。
 */
export function cycleAbsolute(text: string, start: number, end = start): { text: string; start: number; end: number } | null {
  const hits: [from: number, to: number][] = []
  mapRefs(text, (ref, at, length) => {
    const last = at + length
    if (end < at || start > last) return null
    const colon = text.indexOf(':', at)
    const both = !ref.end || ref.start.r === null || ref.start.c === null || (start <= at && end >= last)
    hits.push(both ? [at, last] : start <= colon ? [at, colon] : [colon + 1, last])
    return null
  })
  if (!hits.length) return null
  const [[from, to]] = hits
  const ends = text.slice(from, to).split(':')
  const state = NEXT[(/^\$[A-Za-z]/.test(ends[0]) ? 2 : 0) + (/\$\d/.test(ends[0]) ? 1 : 0)]
  const next = ends
    .map((part) => part.replace(/\$?([A-Za-z]*)\$?(\d*)/, (_, col, row) => (col && (state > 1 ? '$' : '') + col) + (row && (state % 2 ? '$' : '') + row)))
    .join(':')
  const last = from + next.length
  return { text: text.slice(0, from) + next + text.slice(to), start: start === end ? last : from, end: last }
}

const parses = (text: string): boolean => {
  try {
    return !!parseFormula(text.slice(1))
  } catch {
    return false
  }
}

/** 少打的右括號補上 */
function close(text: string): string {
  const depth = [...text.replace(QUOTED, '')].reduce((n, ch) => n + (ch === '(' ? 1 : ch === ')' ? -1 : 0), 0)
  return text + ')'.repeat(Math.max(0, depth))
}

/** 全形的換成半形；字串、工作表名稱裡的字照打的 */
function narrow(text: string): string {
  const parts = text.split(/("[^"]*"|'[^']*'|\uff02[^\uff02]*\uff02|[\u201c\u201d][^\u201c\u201d]*[\u201c\u201d])/)
  return parts.map((part, i) => (i % 2 === 0 ? half(part) : part[0] === "'" ? part : `"${part.slice(1, -1)}"`)).join('')
}

/**
 * 收下公式之前補正（Excel 也會）：少打的右括號補上，全形的括號、逗號、英數字換成半形。
 * 本來就看得懂的不動；補了還是看不懂的，照打的留著。
 */
export function tidyFormula(text: string): string {
  if (!isFormula(text)) return text
  const typed = narrow(text)
  return [close(text), typed, close(typed)].find((next) => next[0] === '=' && parses(next)) ?? text
}
