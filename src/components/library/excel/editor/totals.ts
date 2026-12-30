/**
 * Σ 自動加總：算哪幾格、寫在哪裡。都是純函式。
 */
import type { CellPos, CellRange } from '../formula/cellRef'
import { refsIn } from '../formula/draft'

/**
 * 一格是什麼：
 * - `blank` 沒有內容，可以寫
 * - `empty` 看起來是空的，但不能寫：算出來是空字串的公式、被合併蓋住的
 * - `number` 數字。錯誤值也算：跳過的話，少加了前面那幾格也看不出來
 */
type Kind = 'blank' | 'empty' | 'number' | 'text'

export interface Look {
  kind: (r: number, c: number) => Kind
  /** 打的內容 */
  raw: (r: number, c: number) => string | number
}

/** 結果寫在哪一格、算哪幾塊 */
export interface Total extends CellPos {
  parts: CellRange[]
}

/** first 到 last 的每一個 */
const span = (first: number, last: number): number[] => Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i)

/** 一欄由上往下（col）、一列由左往右（row）看過去 */
function lineOf({ kind, raw }: Look, axis: 'col' | 'row', at: number) {
  const cell = (i: number): [r: number, c: number] => (axis === 'col' ? [i, at] : [at, i])
  return {
    is: (i: number, what: Kind): boolean => kind(...cell(i)) === what,

    /** 第 i 格是小計的話，它加過前面的哪幾格 */
    summed(i: number): number[] {
      const typed = String(raw(...cell(i)))
      if (!/^=\s*SUM\s*\(/i.test(typed)) return []
      return refsIn(typed).flatMap(({ sheet, range: { rs, re, cs, ce } }) => {
        const [from, to, low, high] = axis === 'col' ? [rs, re, cs, ce] : [cs, ce, rs, re]
        return sheet === null && low <= at && at <= high ? span(from, Math.min(to, i - 1)) : []
      })
    },

    part: (from: number, to: number): CellRange => (axis === 'col' ? { rs: from, re: to, cs: at, ce: at } : { rs: at, re: at, cs: from, ce: to }),
  }
}
type Line = ReturnType<typeof lineOf>

/**
 * 第 first 到 last 格要算哪幾段。加總的，小計加過的不再加一次；平均、最大這些，小計不算在內。
 * 頭尾的文字（標題）不放進去；沒有小計時，空的留著，之後填了也算得到
 */
function partsOf(line: Line, first: number, last: number, adds: boolean): CellRange[] {
  const all = span(first, last)
  const left = new Set(adds ? all.flatMap(line.summed) : all.filter((i) => line.summed(i).length))
  const parts: CellRange[] = []
  let from = first
  for (const end of [...all.filter((i) => left.has(i)), last + 1]) {
    const part = span(from, end - 1)
    from = end + 1
    if (!part.some((i) => line.is(i, 'number'))) continue
    const kept = part.filter((i) => line.is(i, 'number') || (!left.size && !line.is(i, 'text')))
    parts.push(line.part(kept[0], kept[kept.length - 1]))
  }
  return parts
}

/** 第 at 格前面的數字：從最靠近的往回，到文字、空的、上一個小計為止。最靠近的就是小計時，前面的都看 */
function before(line: Line, at: number, adds: boolean): { parts: CellRange[]; next: boolean } | null {
  let last = at - 1
  while (last > 0 && (line.is(last, 'blank') || line.is(last, 'empty'))) last--
  if (last < 1 || line.is(last, 'text')) return null
  const total = line.summed(last).length > 0
  const goes = (i: number) => !line.is(i, 'text') && (total || (!line.is(i, 'blank') && !line.summed(i).length))
  let first = last
  while (first > 1 && goes(first - 1)) first--
  const parts = partsOf(line, first, at - 1, adds)
  return parts.length ? { parts, next: last === at - 1 } : null
}
const above = (look: Look, { r, c }: CellPos, adds: boolean) => before(lineOf(look, 'col', c), r, adds)
const beside = (look: Look, { r, c }: CellPos, adds: boolean) => before(lineOf(look, 'row', r), c, adds)

/** 一格旁邊的數字：緊鄰的先，上面再來左邊；都沒有緊鄰的，中間隔著空格也算。adds 是要加起來的 */
export function nearby(look: Look, at: CellPos, adds = true): CellRange[] {
  const found = [above(look, at, adds), beside(look, at, adds)]
  return (found.find((one) => one?.next) ?? found.find((one) => one))?.parts ?? []
}

/**
 * 選了一塊：結果寫在哪幾格。
 *
 * 最後一列（欄）空著的寫在那裡，兩邊都空著就都寫；都有內容的寫在下面第一個空的那一列，只有一列的寫在右邊。
 * 選的那幾格都沒有數字：各找上面、左邊的
 */
export function totalsIn(look: Look, { rs, re, cs, ce }: CellRange, adds = true): Total[] {
  const blank = (r: number, c: number) => look.kind(r, c) === 'blank'
  const number = (r: number, c: number) => look.kind(r, c) === 'number'
  /** 到第 last 欄為止有數字的那幾列；到第 last 列為止有數字的那幾欄 */
  const rowsTo = (last: number) => span(rs, re).filter((r) => span(cs, last).some((c) => number(r, c)))
  const colsTo = (last: number) => span(cs, ce).filter((c) => span(rs, last).some((r) => number(r, c)))
  const acrossTo = (r: number, last: number) => partsOf(lineOf(look, 'row', r), cs, last, adds)
  const downTo = (c: number, last: number) => partsOf(lineOf(look, 'col', c), rs, last, adds)

  const rows = rowsTo(ce)
  const cols = colsTo(re)
  if (!rows.length) {
    const down = span(cs, ce).map((c) => ({ r: rs, c, parts: above(look, { r: rs, c }, adds)?.parts ?? [] }))
    const across = span(rs, re).map((r) => ({ r, c: cs, parts: beside(look, { r, c: cs }, adds)?.parts ?? [] }))
    const [found, other] = [down, across].map((totals) => totals.filter(({ r, c, parts }) => parts.length && blank(r, c)))
    return other.length > found.length ? other : found
  }

  const isRight = rows.every((r) => blank(r, ce))
  const isBelow = cols.every((c) => blank(re, c))
  const totals: Total[] = []
  if (isRight || rs === re) {
    let c = ce
    while (!rows.every((r) => blank(r, c))) c++
    totals.push(...rows.map((r) => ({ r, c, parts: acrossTo(r, Math.min(ce, c - 1)) })))
  }
  if (isBelow || (!isRight && re > rs)) {
    let r = re
    while (!cols.every((c) => blank(r, c))) r++
    totals.push(...cols.map((c) => ({ r, c, parts: downTo(c, Math.min(re, r - 1)) })))
    // 右下角：每一列的結果加起來；哪幾列要加，照第一欄的
    if (isRight && adds && blank(re, ce)) totals.push({ r: re, c: ce, parts: downTo(cols[0], re - 1).map((part) => ({ ...part, cs: ce, ce })) })
  }
  return totals.filter(({ parts }) => parts.length)
}
