/**
 * 格子圖（waffle chart）的格數分配與排列。
 *
 * 一張 10 × 10 的格子 = 100%：每一類佔幾格就塗幾格，比圓餅圖更容易數、也更容易比較小的比例
 * （「100 件裡 3 件報廢」一眼就看得出是 3 格）。給 total 時代表「目標」，沒塗滿的格子就是還沒達成的部分。
 *
 * 格數用最大餘數法（Hamilton）分配：先取整數部分，剩下的格子依小數部分由大到小補，總和一定剛好等於格數。
 * 有值但分到 0 格的類別會向格數最多的類別借 1 格，避免整類消失（圖例仍顯示真實比例）。
 */

export interface WaffleDatum {
  label: string
  value: number | null | undefined
  /** 覆蓋這一類的顏色 */
  color?: string
}

export interface WaffleItem {
  /** 在原始 data 的索引；剩餘（未達成）那一類為 -1 */
  index: number
  label: string
  value: number
  /** 佔總數的比例（0 ~ 1） */
  share: number
  /** 分到的格數 */
  cells: number
  color?: string
  /** 剩餘（未達成）的部分 */
  remainder: boolean
}

export interface WaffleResult {
  items: WaffleItem[]
  /** 計算比例用的總數 */
  total: number
  /** 資料加總超過 total（此時以資料加總為準、沒有剩餘） */
  overflow: boolean
}

export type WaffleDirection = 'row' | 'column'

const clean = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

/**
 * 最大餘數法：把 cells 格依比例分給 values，總和剛好等於 cells
 * @returns 與 values 同順序的格數；全部為 0 時回傳全 0
 */
export function allocateCells(values: readonly number[], cells: number, minOne = true): number[] {
  const vs = values.map(clean)
  const sum = vs.reduce((a, b) => a + b, 0)
  const n = Math.max(0, Math.floor(cells))
  if (!sum || !n) return vs.map(() => 0)
  const exact = vs.map((v) => (v / sum) * n)
  const out = exact.map((e) => Math.floor(e))
  let left = n - out.reduce((a, b) => a + b, 0)
  const order = exact.map((e, i) => ({ i, frac: e - Math.floor(e) })).sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (const { i } of order) {
    if (left <= 0) break
    out[i]++
    left--
  }
  if (minOne) {
    // 🔧 有值卻分到 0 格：向格數最多的借一格（只要對方還剩 2 格以上）
    for (let i = 0; i < vs.length; i++) {
      if (vs[i] > 0 && out[i] === 0) {
        let donor = -1
        for (let j = 0; j < out.length; j++) if (out[j] > 1 && (donor < 0 || out[j] > out[donor])) donor = j
        if (donor < 0) break
        out[donor]--
        out[i] = 1
      }
    }
  }
  return out
}

/**
 * 各類的格數與比例
 * @param total 目標總數；給了且大於資料加總時，多出來的是「剩餘」一類（remainderLabel）
 */
export function waffleItems(data: readonly WaffleDatum[], o: { total?: number | null; cells?: number; remainderLabel?: string } = {}): WaffleResult {
  const cells = o.cells ?? 100
  const values = data.map((d) => clean(d.value))
  const sum = values.reduce((a, b) => a + b, 0)
  const target = o.total != null && Number.isFinite(o.total) && o.total > 0 ? o.total : null
  const overflow = target !== null && sum > target
  const total = target !== null && !overflow ? target : sum
  const rest = total - sum
  const all = rest > 0 ? [...values, rest] : values
  const alloc = allocateCells(all, cells)
  const items: WaffleItem[] = data.map((d, i) => ({
    index: i,
    label: d.label,
    value: values[i],
    share: total ? values[i] / total : 0,
    cells: alloc[i],
    ...(d.color ? { color: d.color } : {}),
    remainder: false,
  }))
  if (rest > 0) items.push({ index: -1, label: o.remainderLabel ?? '', value: rest, share: rest / total, cells: alloc[alloc.length - 1], remainder: true })
  return { items, total, overflow }
}

/**
 * 第 k 格在格子裡的位置
 * row：由左到右、再往下一列；column：由上到下、再往右一欄
 */
export function waffleCellPosition(k: number, rows: number, cols: number, direction: WaffleDirection = 'row'): { row: number; col: number } {
  return direction === 'row' ? { row: Math.floor(k / cols), col: k % cols } : { row: k % rows, col: Math.floor(k / rows) }
}

/** 每一格屬於哪一類（items 的索引）；剩下沒分到的格子為 -1 */
export function waffleCellOwners(items: readonly WaffleItem[], cells: number): number[] {
  const out: number[] = []
  items.forEach((it, i) => {
    for (let c = 0; c < it.cells; c++) out.push(i)
  })
  while (out.length < cells) out.push(-1)
  return out.slice(0, cells)
}
