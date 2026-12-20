/**
 * 堆疊面積圖計算
 *
 * 每期一列、每個系列一欄（例如各不良類別的件數、各產品線的產量），疊起來看總量與組成怎麼隨時間變化。
 * - absolute：直接疊加（看總量）
 * - percent：每期換成佔比（看組成）
 * - stream：以中線為基準上下對稱（流線圖，看各系列的起伏）
 */

export type StackMode = 'absolute' | 'percent' | 'stream'

export interface StackPoint {
  /** 下緣、上緣（畫圖用的座標值） */
  y0: number
  y1: number
  /** 原始值（缺值為 0） */
  value: number
  /** 佔該期總量的比例（總量為 0 時為 0） */
  share: number
}

export interface StackLayer {
  key: string
  points: StackPoint[]
  /** 各期合計 */
  total: number
}

export interface AreaStackResult {
  keys: string[]
  /** 每期的 x 值 */
  xs: string[]
  /** 每期總量（只算顯示中的系列） */
  totals: number[]
  layers: StackLayer[]
  /** 數值軸範圍 */
  domain: [number, number]
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** 沒指定系列時：第一列所有數值欄位（x 欄位除外） */
export function stackKeys(data: readonly Record<string, unknown>[], xField: string): string[] {
  const keys: string[] = []
  for (const d of data) {
    if (!d || typeof d !== 'object') continue
    for (const k of Object.keys(d)) if (k !== xField && typeof d[k] === 'number' && !keys.includes(k)) keys.push(k)
  }
  return keys
}

/**
 * 計算堆疊（負值與缺值視為 0）
 * - stream 用「最小擺動」的中線：每期總量的一半往下移，系列順序依原順序
 */
export function stackSeries(data: readonly Record<string, unknown>[], opts: { xField: string; keys: readonly string[]; mode?: StackMode }): AreaStackResult {
  const mode = opts.mode ?? 'absolute'
  const rows = data.filter((d) => d && typeof d === 'object')
  const keys = [...opts.keys]
  const xs = rows.map((d, i) => String(d[opts.xField] ?? i))
  const values = rows.map((d) => keys.map((k) => num(d[k])))
  const totals = values.map((vs) => vs.reduce((s, v) => s + v, 0))
  const layers: StackLayer[] = keys.map((key) => ({ key, points: [], total: 0 }))
  values.forEach((vs, i) => {
    const tot = totals[i]
    let base = mode === 'stream' ? -tot / 2 : 0
    vs.forEach((v, k) => {
      const h = mode === 'percent' ? (tot > 0 ? v / tot : 0) : v
      layers[k].points.push({ y0: base, y1: base + h, value: v, share: tot > 0 ? v / tot : 0 })
      layers[k].total += v
      base += h
    })
  })
  let domain: [number, number]
  if (mode === 'percent') domain = [0, 1]
  else if (mode === 'stream') {
    const m = Math.max(0, ...totals) / 2
    domain = m > 0 ? [-m, m] : [-1, 1]
  } else {
    const m = Math.max(0, ...totals)
    domain = [0, m > 0 ? m : 1]
  }
  return { keys, xs, totals, layers, domain }
}

/** 某系列佔比最高的一期（index）；全為 0 時為 -1 */
export function peakShare(layer: StackLayer): number {
  let best = -1
  layer.points.forEach((p, i) => {
    if (p.value > 0 && (best < 0 || p.share > layer.points[best].share)) best = i
  })
  return best
}

/** 系列在整段期間的平均佔比（各期佔比的平均；總量為 0 的期略過） */
export function averageShare(layer: StackLayer, totals: readonly number[]): number {
  let s = 0
  let n = 0
  layer.points.forEach((p, i) => {
    if (totals[i] > 0) {
      s += p.share
      n++
    }
  })
  return n ? s / n : 0
}
