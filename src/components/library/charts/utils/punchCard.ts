/**
 * punchCard —— 打卡圖（PunchCardChart）的計算
 *
 * 兩個類別軸交叉成格子（星期 × 小時、產線 × 班別、機台 × 不良類別），每格一個圓，面積和數值成正比。
 * 和熱力圖相比，大小比顏色深淺好比較；配上每列、每欄的合計，看得出集中在哪一天、哪個時段。
 */

export interface PunchCardDatum {
  row: string
  col: string | number
  value: number | null | undefined
}

export interface PunchCardCell {
  /** 列、欄的位置 */
  r: number
  c: number
  row: string
  col: string
  value: number
}

export interface PunchCardGrid {
  rows: string[]
  cols: string[]
  /** rows × cols；沒有資料的格子為 0 */
  values: number[][]
  rowTotals: number[]
  colTotals: number[]
  total: number
  max: number
}

export interface PunchCardOrder {
  /** 列的順序；不給時依資料第一次出現 */
  rows?: readonly string[]
  /** 欄的順序；不給時依資料第一次出現（欄全是數字時由小到大） */
  cols?: readonly (string | number)[]
}

/** 建立格子：同一格有多筆時加總；負值、非數值略過；不在指定順序裡的列 / 欄略過 */
export function punchCardGrid(data: readonly PunchCardDatum[], o: PunchCardOrder = {}): PunchCardGrid {
  const rows = o.rows?.length ? o.rows.map(String) : uniq(data.map((d) => String(d.row ?? '')))
  let cols: string[]
  if (o.cols?.length) cols = o.cols.map(String)
  else {
    const raw = uniq(data.map((d) => String(d.col ?? '')))
    const numeric = raw.length > 0 && raw.every((c) => c.trim() !== '' && Number.isFinite(Number(c)))
    cols = numeric ? raw.sort((a, b) => Number(a) - Number(b)) : raw
  }
  const ri = new Map(rows.map((r, i) => [r, i]))
  const ci = new Map(cols.map((c, i) => [c, i]))
  const values = rows.map(() => cols.map(() => 0))
  for (const d of data) {
    const r = ri.get(String(d.row ?? ''))
    const c = ci.get(String(d.col ?? ''))
    const v = Number(d.value)
    if (r === undefined || c === undefined || d.value === null || d.value === undefined || !Number.isFinite(v) || v < 0) continue
    values[r][c] += v
  }
  const rowTotals = values.map((row) => row.reduce((a, v) => a + v, 0))
  const colTotals = cols.map((_, c) => values.reduce((a, row) => a + row[c], 0))
  let max = 0
  for (const row of values) for (const v of row) max = Math.max(max, v)
  return { rows, cols, values, rowTotals, colTotals, total: rowTotals.reduce((a, v) => a + v, 0), max }
}

function uniq(list: string[]): string[] {
  return [...new Set(list)]
}

/** 圓的半徑：面積和數值成正比；有值但很小時至少 minR，0 為 0 */
export function punchRadius(value: number, max: number, maxR: number, minR = 1.5): number {
  if (!(value > 0) || !(max > 0) || !(maxR > 0)) return 0
  return Math.max(Math.min(minR, maxR), Math.sqrt(value / max) * maxR)
}

/** 最大的一格（同值取先出現的） */
export function punchPeak(g: PunchCardGrid): PunchCardCell | null {
  let best: PunchCardCell | null = null
  g.values.forEach((row, r) =>
    row.forEach((value, c) => {
      if (value > 0 && (!best || value > best.value)) best = { r, c, row: g.rows[r], col: g.cols[c], value }
    }),
  )
  return best
}

export type PunchMove = 'left' | 'right' | 'up' | 'down' | 'rowStart' | 'rowEnd'

/** 鍵盤移動（停在邊界） */
export function punchStep(g: PunchCardGrid, r: number, c: number, move: PunchMove): { r: number; c: number } {
  const R = g.rows.length
  const C = g.cols.length
  if (!R || !C) return { r: 0, c: 0 }
  const clampR = (x: number) => Math.min(R - 1, Math.max(0, x))
  const clampC = (x: number) => Math.min(C - 1, Math.max(0, x))
  switch (move) {
    case 'left':
      return { r: clampR(r), c: clampC(c - 1) }
    case 'right':
      return { r: clampR(r), c: clampC(c + 1) }
    case 'up':
      return { r: clampR(r - 1), c: clampC(c) }
    case 'down':
      return { r: clampR(r + 1), c: clampC(c) }
    case 'rowStart':
      return { r: clampR(r), c: 0 }
    default:
      return { r: clampR(r), c: C - 1 }
  }
}

/** 欄標籤要隔幾個寫一個才放得下 */
export function labelEvery(count: number, cellWidth: number, labelWidth: number): number {
  if (count <= 0 || cellWidth <= 0) return 1
  return Math.max(1, Math.ceil((labelWidth + 4) / cellWidth))
}
