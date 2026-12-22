/**
 * 龍捲風圖（單因子敏感度分析）的計算
 * - 每個變數各自調到偏低、偏高時，結果分別是多少（其餘變數維持基準）
 * - 擺幅 = |偏高結果 − 偏低結果|，依擺幅由大到小排，最上面就是最該管的變數
 * - 有目標值時，標出哪些變數單獨變動就可能讓結果越過目標
 */

export interface TornadoRow {
  /** 原始資料列索引 */
  index: number
  label: string
  /** 輸入偏低時的結果 */
  low: number
  /** 輸入偏高時的結果 */
  high: number
  /** 輸入值的顯示文字（沒有欄位時為空字串） */
  lowInput: string
  highInput: string
  min: number
  max: number
  swing: number
  /** 占全部擺幅的比例（0～1） */
  share: number
  /** 目標值落在 min～max 之間 */
  crossesTarget: boolean
  datum: Record<string, unknown>
}

export interface TornadoOptions {
  labelField: string
  lowField: string
  highField: string
  lowInputField?: string
  highInputField?: string
  target?: number | null
}

export type TornadoSort = 'swing' | 'none'

const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN)
const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v))

/** 整理資料；偏低或偏高不是數字的列略過 */
export function tornadoRows(data: readonly Record<string, unknown>[], o: TornadoOptions): TornadoRow[] {
  const rows: TornadoRow[] = []
  data.forEach((d, index) => {
    if (!d || typeof d !== 'object') return
    const low = num(d[o.lowField])
    const high = num(d[o.highField])
    if (!Number.isFinite(low) || !Number.isFinite(high)) return
    const min = Math.min(low, high)
    const max = Math.max(low, high)
    const target = o.target
    rows.push({
      index,
      label: text(d[o.labelField]) || `#${index + 1}`,
      low,
      high,
      lowInput: o.lowInputField ? text(d[o.lowInputField]) : '',
      highInput: o.highInputField ? text(d[o.highInputField]) : '',
      min,
      max,
      swing: max - min,
      share: 0,
      crossesTarget: typeof target === 'number' && Number.isFinite(target) && min <= target && target <= max,
      datum: d,
    })
  })
  const total = rows.reduce((s, r) => s + r.swing, 0)
  for (const r of rows) r.share = total > 0 ? r.swing / total : 0
  return rows
}

/** 依擺幅由大到小（同擺幅維持原順序）；none 時維持資料順序 */
export function sortTornado(rows: readonly TornadoRow[], sort: TornadoSort = 'swing'): TornadoRow[] {
  if (sort === 'none') return [...rows]
  return [...rows].sort((a, b) => b.swing - a.swing || a.index - b.index)
}

/** 前 k 項占全部擺幅的比例 */
export function topShare(sorted: readonly TornadoRow[], k: number): number {
  let s = 0
  for (let i = 0; i < Math.min(k, sorted.length); i++) s += sorted[i].share
  return s
}

/** 橫軸範圍：包含所有結果、基準與目標，兩邊各留 5% */
export function tornadoDomain(rows: readonly TornadoRow[], baseline: number, target: number | null = null): [number, number] {
  let lo = baseline
  let hi = baseline
  for (const r of rows) {
    lo = Math.min(lo, r.min)
    hi = Math.max(hi, r.max)
  }
  if (target !== null && Number.isFinite(target)) {
    lo = Math.min(lo, target)
    hi = Math.max(hi, target)
  }
  const pad = (hi - lo || Math.abs(baseline) || 1) * 0.05
  return [lo - pad, hi + pad]
}

export interface TornadoCombined {
  /** 均方根合併：各變數互相獨立時的合理範圍 */
  rss: [number, number]
  /** 所有變數同時偏到對結果最低、最高的那一側 */
  worst: [number, number]
}

/** 全部變數同時變動的範圍；兩個方向分開算（偏低、偏高的影響不一定對稱） */
export function tornadoCombined(rows: readonly TornadoRow[], baseline: number): TornadoCombined {
  let down = 0
  let up = 0
  let down2 = 0
  let up2 = 0
  for (const r of rows) {
    const lo = Math.min(0, r.min - baseline)
    const hi = Math.max(0, r.max - baseline)
    down += lo
    up += hi
    down2 += lo * lo
    up2 += hi * hi
  }
  return { rss: [baseline - Math.sqrt(down2), baseline + Math.sqrt(up2)], worst: [baseline + down, baseline + up] }
}

export type TornadoSide = 'low' | 'high'
/** 試算：資料列索引 → 輸入偏低或偏高；沒列到的維持基準 */
export type TornadoScenario = Record<number, TornadoSide>

/** 試算結果：基準加上各變數單獨的影響（不含交互作用）；沒有任何變數時為 null */
export function tornadoScenario(rows: readonly TornadoRow[], baseline: number, scenario: TornadoScenario): number | null {
  const picked = rows.filter((r) => scenario[r.index])
  return picked.length ? picked.reduce((s, r) => s + r[scenario[r.index]] - baseline, baseline) : null
}

/** 基準線左側（結果變低）或右側（結果變高）對應哪一種輸入；那一側沒有影響時為 null，兩種都在同一側時取影響大的 */
export function tornadoSideAt(r: TornadoRow, baseline: number, left: boolean): TornadoSide | null {
  const lo = left ? baseline - r.low : r.low - baseline
  const hi = left ? baseline - r.high : r.high - baseline
  if (lo <= 0 && hi <= 0) return null
  return lo >= hi ? 'low' : 'high'
}
