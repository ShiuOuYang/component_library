/**
 * 穴位盤（ChptTrayMap）：托盤、治具、拼板、測試座等 rows × cols 的位置。
 *
 * 位置代號：列用字母（A、B … Z、AA …）或數字，欄用數字，例如 'A1'、'C12'；
 * 也可以用 'R1C1' 形式（rowLabels: 'number'）。
 * 狀態存成 { 位置代號: 狀態值 }，沒有的位置是空的。
 */

export type TrayTone = 'success' | 'danger' | 'warning' | 'info' | 'primary' | 'neutral'

export interface TrayStatus {
  value: string
  label: string
  /** 格子裡顯示的短字（預設用 label 的第一個字） */
  short?: string
  tone?: TrayTone
}

/** 位置代號 → 狀態值 */
export type TrayMarks = Record<string, string>

export type TrayRowLabels = 'alpha' | 'number'
/** 填位順序：逐列、逐欄、蛇行（每列方向交替） */
export type TrayOrder = 'row' | 'column' | 'serpentine'

/** 0 → 'A'，25 → 'Z'，26 → 'AA' */
export function rowLetter(index: number): string {
  let n = index + 1
  let s = ''
  while (n > 0) {
    const r = (n - 1) % 26
    s = String.fromCharCode(65 + r) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

/** 位置代號（row、col 從 0 開始） */
export function trayPosition(row: number, col: number, rowLabels: TrayRowLabels = 'alpha'): string {
  return rowLabels === 'alpha' ? `${rowLetter(row)}${col + 1}` : `R${row + 1}C${col + 1}`
}

/** 解析位置代號；格式不對回傳 null */
export function parseTrayPosition(id: string): { row: number; col: number } | null {
  const s = id.trim().toUpperCase()
  const rc = /^R(\d+)C(\d+)$/.exec(s)
  if (rc) {
    const row = Number(rc[1]) - 1
    const col = Number(rc[2]) - 1
    return row >= 0 && col >= 0 ? { row, col } : null
  }
  const m = /^([A-Z]+)(\d+)$/.exec(s)
  if (!m) return null
  let row = 0
  for (const ch of m[1]) row = row * 26 + (ch.charCodeAt(0) - 64)
  const col = Number(m[2]) - 1
  return col >= 0 ? { row: row - 1, col } : null
}

export interface TrayLayout {
  rows: number
  cols: number
  rowLabels?: TrayRowLabels
  /** 沒有穴位的位置（缺角、治具挖空） */
  missing?: string[]
}

/** 依填位順序列出所有可用位置 */
export function trayOrder(layout: TrayLayout, order: TrayOrder = 'row'): string[] {
  const { rows, cols, rowLabels = 'alpha' } = layout
  const missing = new Set((layout.missing ?? []).map((m) => m.toUpperCase()))
  const out: string[] = []
  const push = (r: number, c: number): void => {
    const id = trayPosition(r, c, rowLabels)
    if (!missing.has(id)) out.push(id)
  }
  if (order === 'column') {
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) push(r, c)
  } else {
    for (let r = 0; r < rows; r++) {
      const reverse = order === 'serpentine' && r % 2 === 1
      for (let i = 0; i < cols; i++) push(r, reverse ? cols - 1 - i : i)
    }
  }
  return out
}

/** 依順序找下一個空位；滿了回傳 null */
export function nextEmptyPosition(marks: TrayMarks, layout: TrayLayout, order: TrayOrder = 'row'): string | null {
  return trayOrder(layout, order).find((id) => !marks[id]) ?? null
}

export interface TraySummary {
  /** 可用位置數（扣掉 missing） */
  total: number
  /** 有狀態的位置數 */
  marked: number
  empty: number
  /** 各狀態值的數量 */
  counts: Record<string, number>
}

export function summarizeTray(marks: TrayMarks, layout: TrayLayout): TraySummary {
  const positions = trayOrder(layout)
  const counts: Record<string, number> = {}
  let marked = 0
  for (const id of positions) {
    const v = marks[id]
    if (!v) continue
    marked++
    counts[v] = (counts[v] ?? 0) + 1
  }
  return { total: positions.length, marked, empty: positions.length - marked, counts }
}

/** 設定一個位置（value 為空字串時清掉），回傳新的物件 */
export function setTrayMark(marks: TrayMarks, id: string, value: string): TrayMarks {
  const next = { ...marks }
  if (value) next[id] = value
  else delete next[id]
  return next
}
