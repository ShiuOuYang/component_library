/**
 * ABC / XYZ 分析：依金額（ABC）與需求變異（XYZ）把料號分成 9 類，決定庫存策略。
 *
 * - ABC：依年用金額由大到小排序累計占比。累計占比（不含自己）還沒到 A 門檻（預設 80%）的是 A，
 *   還沒到 B 門檻（預設 95%）的是 B，其餘是 C。所以「跨過 80% 的那一項」仍算 A
 * - XYZ：各期需求的變異係數 CV = 標準差 / 平均（母體標準差）。CV ≤ X 門檻（預設 0.5）是 X（穩定），
 *   ≤ Y 門檻（預設 1.0）是 Y（有波動），其餘是 Z（不規則）。平均為 0（沒有需求）算 Z
 */
import { compareNatural } from '../../shared/intl'

export type AbcClass = 'A' | 'B' | 'C'
export type XyzClass = 'X' | 'Y' | 'Z'

export const ABC_CLASSES: AbcClass[] = ['A', 'B', 'C']
export const XYZ_CLASSES: XyzClass[] = ['X', 'Y', 'Z']

export interface AbcXyzItem {
  id: string
  name?: string
  /** 各期需求量 */
  demand: number[]
  /** 單價；金額 = 需求總量 × 單價 */
  unitCost?: number
  /** 直接指定金額（給了就不用 demand × unitCost） */
  value?: number
}

export interface AbcXyzThresholds {
  /** ABC 的累計占比門檻 [A, B]，預設 [0.8, 0.95] */
  abc: [number, number]
  /** XYZ 的 CV 門檻 [X, Y]，預設 [0.5, 1] */
  xyz: [number, number]
}

export const DEFAULT_ABC_XYZ_THRESHOLDS: AbcXyzThresholds = { abc: [0.8, 0.95], xyz: [0.5, 1] }

export interface AbcXyzRow {
  id: string
  name: string
  value: number
  /** 占總金額比例 */
  share: number
  /** 含自己的累計占比 */
  cumShare: number
  /** 依金額的排名（1 起算） */
  rank: number
  /** 平均需求 */
  mean: number
  /** 變異係數；沒有需求時為 Infinity */
  cv: number
  abc: AbcClass
  xyz: XyzClass
}

export interface AbcXyzCell {
  abc: AbcClass
  xyz: XyzClass
  count: number
  value: number
  /** 占總金額比例 */
  share: number
  ids: string[]
}

export interface AbcXyzResult {
  /** 依金額由大到小 */
  rows: AbcXyzRow[]
  /** 3 × 3 格，順序 AX、AY、AZ、BX…CZ */
  cells: AbcXyzCell[]
  total: number
}

/** 依累計占比（不含自己）分 ABC */
export function abcClass(prevCumShare: number, thresholds: [number, number] = DEFAULT_ABC_XYZ_THRESHOLDS.abc): AbcClass {
  if (prevCumShare < thresholds[0]) return 'A'
  if (prevCumShare < thresholds[1]) return 'B'
  return 'C'
}

/** 依 CV 分 XYZ */
export function xyzClass(cv: number, thresholds: [number, number] = DEFAULT_ABC_XYZ_THRESHOLDS.xyz): XyzClass {
  if (cv <= thresholds[0]) return 'X'
  if (cv <= thresholds[1]) return 'Y'
  return 'Z'
}

/** 平均與變異係數（母體標準差）；平均為 0 時 CV 為 Infinity */
export function demandCv(demand: number[]): { mean: number; cv: number } {
  const xs = demand.filter((v) => Number.isFinite(v))
  if (!xs.length) return { mean: 0, cv: Infinity }
  const mean = xs.reduce((s, v) => s + v, 0) / xs.length
  if (mean <= 0) return { mean, cv: Infinity }
  const sd = Math.sqrt(xs.reduce((s, v) => s + (v - mean) ** 2, 0) / xs.length)
  return { mean, cv: sd / mean }
}

export function itemValue(item: AbcXyzItem): number {
  if (item.value !== undefined) return Math.max(0, item.value)
  const qty = item.demand.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0)
  return Math.max(0, qty * (item.unitCost ?? 1))
}

export function abcXyz(items: AbcXyzItem[], thresholds: Partial<AbcXyzThresholds> = {}): AbcXyzResult {
  const th: AbcXyzThresholds = { ...DEFAULT_ABC_XYZ_THRESHOLDS, ...thresholds }
  const valued = items.map((it, i) => ({ it, i, value: itemValue(it) }))
  // 金額相同時維持原順序（穩定排序）
  valued.sort((a, b) => b.value - a.value || a.i - b.i)
  const total = valued.reduce((s, v) => s + v.value, 0)
  let cum = 0
  const rows: AbcXyzRow[] = valued.map(({ it, value }, k) => {
    const share = total > 0 ? value / total : 0
    // 總金額為 0 時全部算 C
    const abc = total > 0 ? abcClass(cum, th.abc) : 'C'
    cum += share
    const { mean, cv } = demandCv(it.demand)
    return { id: it.id, name: it.name ?? it.id, value, share, cumShare: cum, rank: k + 1, mean, cv, abc, xyz: xyzClass(cv, th.xyz) }
  })
  const cells: AbcXyzCell[] = []
  for (const abc of ABC_CLASSES) {
    for (const xyz of XYZ_CLASSES) {
      const rs = rows.filter((r) => r.abc === abc && r.xyz === xyz)
      const value = rs.reduce((s, r) => s + r.value, 0)
      cells.push({ abc, xyz, count: rs.length, value, share: total > 0 ? value / total : 0, ids: rs.map((r) => r.id) })
    }
  }
  return { rows, cells, total }
}

/** 名稱或料號包含關鍵字的項目（不分大小寫，維持金額由大到小）；空字串時回傳空陣列 */
export function searchAbcXyz(rows: readonly AbcXyzRow[], query: string): AbcXyzRow[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return rows.filter((r) => r.name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q))
}

export type AbcXyzSortKey = 'name' | 'value' | 'mean' | 'cv'
export interface AbcXyzSort {
  key: AbcXyzSortKey
  dir: 'asc' | 'desc'
}

/** 排序明細（不改動原陣列）；CV 無法計算（沒有需求）的一律排最後 */
export function sortAbcXyzRows(rows: readonly AbcXyzRow[], sort: AbcXyzSort): AbcXyzRow[] {
  const sign = sort.dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    if (sort.key === 'name') return sign * compareNatural(a.name, b.name) || a.rank - b.rank
    const x = a[sort.key]
    const y = b[sort.key]
    const fx = Number.isFinite(x)
    const fy = Number.isFinite(y)
    if (fx !== fy) return fx ? -1 : 1
    return (fx ? sign * (x - y) : 0) || a.rank - b.rank
  })
}
