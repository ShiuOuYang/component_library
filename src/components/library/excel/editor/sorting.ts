/**
 * 排序：排哪幾列、哪幾欄，標題、合計留在原位。都是純函式。
 *
 * 🔧 原本選多少就排多少：只點一格沒有反應；點欄名的話只有那一欄自己動，跟旁邊的對不起來；標題也一起排進去
 */
import type { CellPos, CellRange } from '../formula/cellRef'
import { refsIn } from '../formula/draft'
import { shiftFormula } from '../formula/refRewrite'
import type { MergeRange } from '../sheetOps'
import { compareKeys, sortKey } from '../values'

export type SortDirection = 'asc' | 'desc'

/** 排序要看的；表格外面的都是沒有內容 */
export interface SortLook {
  filled: (r: number, c: number) => boolean
  /** 算好的值；沒有內容的是 '' */
  value: (r: number, c: number) => string | number
  /** 公式；不是公式的是 '' */
  formula: (r: number, c: number) => string
  /** 粗體、有底色 */
  marked: (r: number, c: number) => boolean
  merges: readonly MergeRange[]
  /** 內容到第幾列、第幾欄 */
  rows: number
  cols: number
  /** 凍結了幾列 */
  frozen: number
}

/** 會動的那幾列、那幾欄 */
export interface SortArea extends CellRange {
  /** 照哪一欄排 */
  key: number
  /** 留在原位的標題在第幾列；沒有的是 0 */
  head: number
  /** 第幾列是不是標題，是猜的；不用猜的是 0 */
  guessed: number
  /** 旁邊還有資料，沒有一起動 */
  partial: boolean
}

/** 不能排：不到兩列資料、有合併的（在哪裡）、中間有小計（第幾列）、下面是另一張表（從第幾列開始） */
export type SortStop = { stop: 'nothing' } | { stop: 'merged'; at: CellRange } | { stop: 'subtotal' | 'apart'; at: number }

/** 選到的那一塊，連標題、合計。whole 是從最上面開始的；picked 是使用者自己選了好幾列 */
type Block = CellRange & { whole: boolean; picked: boolean }

/** 大標題最多佔幾列 */
const TITLES = 4
/** 猜標題時往下看幾列 */
const NEAR = 20

const span = (first: number, last: number): number[] => Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i)
/** 這一列有內容的是哪幾欄 */
const filledIn = ({ filled }: SortLook, r: number, { cs, ce }: CellRange): number[] => span(cs, ce).filter((c) => filled(r, c))

/** 頭尾空的幾列不算；全部都是空的是 null */
function trimmed(look: SortLook, area: CellRange): CellRange | null {
  let { rs, re } = area
  while (rs <= re && !filledIn(look, re, area).length) re--
  while (rs <= re && !filledIn(look, rs, area).length) rs++
  return rs > re ? null : { ...area, rs, re }
}

/** 連在一起的那一塊：四周都空的為止（Excel 也是）。斜的也算連著：上下兩列多看一格就夠了 */
function blockAround(look: SortLook, { r, c }: CellPos): Block | null {
  let [rs, re, cs, ce] = [r, r, c, c]
  const inRow = (at: number) => span(cs - 1, ce + 1).some((i) => look.filled(at, i))
  const inCol = (at: number) => span(rs, re).some((i) => look.filled(i, at))
  for (let was = -1; was !== re - rs + ce - cs; ) {
    was = re - rs + ce - cs
    while (inRow(re + 1)) re++
    while (inRow(rs - 1)) rs--
    while (inCol(ce + 1)) ce++
    while (inCol(cs - 1)) cs--
  }
  const block = trimmed(look, { rs, re, cs, ce })
  return block && { ...block, whole: true, picked: false }
}

/** 選了好幾欄的就是那幾欄；只選一欄的，旁邊連著的一起動；只點一格、只選一列的，是那一格所在的整塊 */
function blockOf(look: SortLook, picked: CellRange | null, at: CellPos): Block | null {
  if (!picked || picked.rs === picked.re) return blockAround(look, at)
  let { rs, cs, ce } = picked
  let re = Math.min(picked.re, look.rows)
  const whole = rs === 1 && picked.re >= look.rows
  if (cs === ce) {
    if (whole) {
      // 點欄名：從第一格所在的那一塊到最後一格所在的那一塊，中間空了幾列也算
      const own = span(rs, re).filter((r) => look.filled(r, cs))
      if (!own.length) return null
      rs = blockAround(look, { r: own[0], c: cs })!.rs
      re = blockAround(look, { r: own[own.length - 1], c: cs })!.re
    }
    const inCol = (c: number) => span(rs, re).some((r) => look.filled(r, c))
    while (inCol(cs - 1)) cs--
    while (inCol(ce + 1)) ce++
  }
  const block = trimmed(look, { rs, re, cs, ce: Math.min(ce, look.cols) })
  return block && { ...block, whole, picked: true }
}

/** 標題：都是字，下面多半是數字、日期；或只有這一列是粗體、有底色。空一列才是資料的也算 */
function isHead(look: SortLook, r: number, block: Block): boolean {
  const [own, next] = [filledIn(look, r, block), filledIn(look, r + 1, block)]
  if (!own.length) return false
  if (own.every((c) => look.marked(r, c)) && !next.every((c) => look.marked(r + 1, c))) return true
  const kind = (row: number, c: number) => sortKey(look.value(row, c))?.[0]
  const below = (c: number) => span(r + 1, Math.min(block.re, r + NEAR)).flatMap((row) => kind(row, c) ?? [])
  const measured = (kinds: number[]) => kinds.filter((one) => one === 0).length * 2 > kinds.length
  return own.every((c) => kind(r, c) === 1) && own.some((c) => measured(below(c)))
}

/** 從第幾列開始是資料，guessed 是哪一列用猜的。凍結的是標題，不用猜 */
function dataFrom(look: SortLook, block: Block, merges: readonly MergeRange[], flip: boolean): { top: number; guessed: number } {
  const { rs, re, cs, ce, whole } = block
  if (look.frozen >= rs && look.frozen < re) return { top: look.frozen + 1, guessed: 0 }

  let top = rs
  /** 上面有大標題：接著的那一列是欄名 */
  let named = false
  // 橫著合併的是大標題，或上下兩層的欄名
  for (;;) {
    const over = merges.filter((m) => m.r <= top && top < m.r + m.rows)
    if (!over.some((m) => m.cols > 1)) break
    named = over.some((m) => m.c <= cs && ce < m.c + m.cols)
    top = Math.max(...over.map((m) => m.r + m.rows))
  }
  // 沒有合併的：只有一格有字，下面才有好幾格
  const first = whole ? span(top, Math.min(re, top + TITLES)).find((r) => filledIn(look, r, block).length > 1) : undefined
  if (first && first > top && (filledIn(look, first, block).length > 2 || isHead(look, first, block))) {
    top = first
    named = true
  }

  const head = named || isHead(look, top, block)
  // 自己選的那幾列上面還有內容：標題多半已經避開了，不用再問
  const sure = !head && filledIn(look, rs - 1, block).length > 0
  return { top: head === flip ? top : top + 1, guessed: sure ? 0 : top }
}

/** 合計、平均：公式算的是同一欄上面好幾列，又不是照著上一格填下來的（自動編號 =MAX(A$1:A1)+1 每一列都有） */
function isTotal(look: SortLook, r: number, top: number, { cs, ce }: CellRange): boolean {
  return span(cs, ce).some((c) => {
    const formula = look.formula(r, c)
    if (!formula) return false
    const above = look.formula(r - 1, c)
    return (
      refsIn(formula).some(({ sheet, range }) => sheet === null && range.rs < range.re && top <= range.re && range.re < r && range.cs <= c && c <= range.ce) &&
      !(above && `=${shiftFormula(above.slice(1), 1, 0)}` === formula)
    )
  })
}

/**
 * 排哪裡。
 *
 * @param picked 選到的範圍；只點了一格的是 null
 * @param at 作用中的那一格
 * @param flip 標題猜錯了：猜是標題的一起排，猜不是的留在原位
 */
export function sortArea(look: SortLook, picked: CellRange | null, at: CellPos, flip = false): SortArea | SortStop {
  const block = blockOf(look, picked, at)
  if (!block) return { stop: 'nothing' }
  const { cs, ce } = block
  const merges = look.merges.filter((m) => m.c <= ce && cs < m.c + m.cols)
  const { top, guessed } = dataFrom(look, block, merges, flip)

  // 點欄名、整張表都選的：空一列之後又有標題的是另一張表，不能混在一起
  const apart = block.whole && span(top + 1, block.re).find((r) => !filledIn(look, r - 1, block).length && isHead(look, r, block))
  if (apart) return { stop: 'apart', at: apart }

  // 合計把資料分成好幾組，最後一個合計下面的（稅額、簽名）不是資料
  const groups: [number, number][] = []
  let from = top
  for (const r of span(top, block.re)) {
    if (!isTotal(look, r, top, block)) continue
    if (r > from) groups.push([from, r - 1])
    from = r + 1
  }
  if (!groups.length) groups.push([from, block.re])
  if (block.picked && groups.length > 1) return { stop: 'subtotal', at: groups[0][1] + 1 }
  const [rs, re] = groups.find(([, last]) => at.r <= last + 1) ?? groups[groups.length - 1]

  const merged = merges.find((m) => m.r <= re && rs < m.r + m.rows)
  if (merged) return { stop: 'merged', at: { rs: merged.r, re: merged.r + merged.rows - 1, cs: merged.c, ce: merged.c + merged.cols - 1 } }
  const key = cs <= at.c && at.c <= ce ? at.c : cs
  const rows = span(rs, re)
  if (rows.length < 2 || !rows.some((r) => look.filled(r, key))) return { stop: 'nothing' }
  const partial = [cs - 1, ce + 1].some((c) => rows.some((r) => look.filled(r, c)))
  return { rs, re, cs, ce, key, head: top > block.rs ? top - 1 : 0, guessed, partial }
}

/** 排好之後由上到下是原本的第幾列。一樣大的照原本的順序：先排 B 欄再排 A 欄，A 一樣的還是照 B */
export function sortedRows(look: SortLook, { rs, re, key }: Pick<SortArea, 'rs' | 're' | 'key'>, direction: SortDirection): number[] {
  return span(rs, re)
    .map((r) => ({ r, key: sortKey(look.value(r, key)) }))
    .sort((a, b) => compareKeys(a.key, b.key, direction))
    .map(({ r }) => r)
}
