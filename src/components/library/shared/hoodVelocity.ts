/**
 * 局部排氣裝置控制風速量測：
 * 包圍式氣罩量開口面各點風速，取最低值；外裝式氣罩量距罩口最遠作業位置的捕捉風速，亦取最低值，
 * 與法規控制風速比較（預設依有機溶劑：包圍式 0.4、側方／下方外裝式 0.5、上方外裝式 1.0 m/s）。
 * 另以平均風速 × 開口面積估算排氣量（m³/min）。
 */

export type HoodType = 'enclosing' | 'side' | 'down' | 'up'
export type HoodStandard = 'organic' | 'specificGas' | 'particulate'

export const HOOD_REQUIRED: Record<HoodStandard, Record<HoodType, number>> = {
  organic: { enclosing: 0.4, side: 0.5, down: 0.5, up: 1.0 },
  specificGas: { enclosing: 0.5, side: 1.0, down: 1.0, up: 1.0 },
  particulate: { enclosing: 1.0, side: 1.0, down: 1.0, up: 1.0 },
}

export interface HoodStats {
  n: number
  avg: number
  min: number
  max: number
  /** 平均風速 × 面積 × 60，m³/min；沒有面積時為 null */
  flow: number | null
}

export type HoodRejectKind = 'noHood' | 'incomplete'

export interface HoodRecord {
  id: string
  at: number
  hood: string
  type: HoodType
  standard: HoodStandard
  required: number
  points: number[]
  /** 開口寬 × 高 m */
  width?: number
  height?: number
  avg: number
  min: number
  flow: number | null
  pass: boolean
  by?: string
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** 統計；有任一點沒填（null / 負數）時為 null */
export function hoodStats(points: readonly (number | null | undefined)[], width?: number | null, height?: number | null): HoodStats | null {
  if (!points.length) return null
  const vals: number[] = []
  for (const p of points) {
    if (typeof p !== 'number' || !Number.isFinite(p) || p < 0) return null
    vals.push(p)
  }
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length
  const area = typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0 ? width * height : null
  return { n: vals.length, avg: r2(avg), min: Math.min(...vals), max: Math.max(...vals), flow: area === null ? null : Math.round(avg * area * 60 * 10) / 10 }
}

/** 是否符合（最低風速 ≥ 控制風速） */
export function hoodPass(stats: HoodStats, required: number): boolean {
  return stats.min >= required
}

/** 低於控制風速的點位索引 */
export function hoodLowPoints(points: readonly (number | null | undefined)[], required: number): number[] {
  const out: number[] = []
  points.forEach((p, i) => {
    if (typeof p === 'number' && p < required) out.push(i)
  })
  return out
}

/** 記錄前檢查 */
export function checkHoodRecord(hood: string, points: readonly (number | null | undefined)[]): HoodRejectKind | null {
  if (!hood.trim()) return 'noHood'
  if (hoodStats(points) === null) return 'incomplete'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個量測編號：HV-年月日-流水號 */
export function nextHoodId(records: readonly HoodRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `HV-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
