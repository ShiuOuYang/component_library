/**
 * 儲存格座標工具
 *
 * 純座標運算，與工作表內容無關。抽出來讓公式引擎與編輯器共用，
 * 也才測得到（原本整包埋在 ChptExcelEditor.vue 裡）。
 */

const NAMES: string[] = []

/** 欄索引（1-based）→ 欄名："A"、"Z"、"AA" */
export function colName(c: number): string {
  // ✅ 每讀一格都要組一次「A1」：上萬格的公式會叫上百萬次，算過的記著
  if (NAMES[c] !== undefined) return NAMES[c]
  let n = c
  let s = ''
  while (n > 0) {
    const mod = (n - 1) % 26
    s = String.fromCharCode(65 + mod) + s
    n = Math.floor((n - 1) / 26)
  }
  return (NAMES[c] = s)
}

/** 欄名 → 欄索引（1-based），不分大小寫："AA" → 27 */
export function colIndex(name: string): number {
  let col = 0
  for (const ch of name.toUpperCase()) col = col * 26 + (ch.charCodeAt(0) - 64)
  return col
}

/** (列, 欄) → "A1" */
export function cellRef(r: number, c: number): string {
  return colName(c) + r
}

/** 一個儲存格座標（皆為 1-based） */
export interface CellPos {
  r: number
  c: number
}

/** 一塊範圍：第 rs～re 列、第 cs～ce 欄 */
export interface CellRange {
  rs: number
  re: number
  cs: number
  ce: number
}

/** 這一格在不在範圍裡 */
export function hasCell({ rs, re, cs, ce }: CellRange, { r, c }: CellPos): boolean {
  return rs <= r && r <= re && cs <= c && c <= ce
}

/** 兩塊範圍有沒有疊到 */
export function overlaps(a: CellRange, b: CellRange): boolean {
  return a.rs <= b.re && b.rs <= a.re && a.cs <= b.ce && b.cs <= a.ce
}

/** 一塊範圍 → "A1:B3"；只有一格的是 "A1" */
export function rangeRef({ rs, re, cs, ce }: CellRange): string {
  const first = cellRef(rs, cs)
  return rs === re && cs === ce ? first : `${first}:${cellRef(re, ce)}`
}

/** "A1" 是否為合法的儲存格參照 */
export function isCellRef(ref: string): boolean {
  return /^[A-Za-z]+\d+$/.test(ref.trim())
}

/**
 * "A1" → { r: 1, c: 1 }
 *
 * 格式不合法時回傳左上角 —— 呼叫端在解析公式時無從中止，
 * 給一個確定的座標比拋錯更容易處理。需要區分合法性時請先用 isCellRef()。
 */
export function parseRef(ref: string): CellPos {
  const m = ref.trim().match(/^([A-Za-z]+)(\d+)$/)
  if (!m) return { r: 1, c: 1 }

  return { r: parseInt(m[2], 10), c: colIndex(m[1]) }
}

/** "A1:B3" 是否為合法的範圍 */
export function isRangeRef(token: string): boolean {
  const t = token.trim()
  if (!t.includes(':')) return isCellRef(t)
  const parts = t.split(':')
  return parts.length === 2 && parts.every(isCellRef)
}

/**
 * 解析範圍字串 "A1:B3" 或單格 "A1"，回傳涵蓋的所有座標。
 *
 * 兩端點順序顛倒（"B3:A1"）也能正確展開。
 * 格式不合法時回傳空陣列 —— 原本會把 "A3)+SUM(B1" 這種破碎的字串
 * 硬解成 A1，靜默算出錯誤的結果。
 */
export function resolveRange(token: string): CellPos[] {
  const t = token.trim().toUpperCase()
  if (!isRangeRef(t)) return []

  if (!t.includes(':')) return [parseRef(t)]

  const [a, b] = t.split(':')
  const p1 = parseRef(a)
  const p2 = parseRef(b)
  const r1 = Math.min(p1.r, p2.r)
  const r2 = Math.max(p1.r, p2.r)
  const c1 = Math.min(p1.c, p2.c)
  const c2 = Math.max(p1.c, p2.c)

  const cells: CellPos[] = []
  for (let rr = r1; rr <= r2; rr++) {
    for (let cc = c1; cc <= c2; cc++) cells.push({ r: rr, c: cc })
  }
  return cells
}
