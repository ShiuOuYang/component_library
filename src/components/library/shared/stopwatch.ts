/**
 * stopwatch — 碼表的時間格式與分段統計（ChptStopwatch 用，也可單獨使用）
 */

/**
 * 毫秒 → 碼表顯示：`0:12.4`、`12:03.0`、`1:02:03.0`（一小時以上才顯示小時）。
 * precision 是秒的小數位數（0–3），無條件捨去（碼表不會先跳到下一個數字）。
 */
export function formatStopwatch(ms: number, precision = 1): string {
  if (!Number.isFinite(ms) || ms < 0) ms = 0
  const p = Math.max(0, Math.min(3, Math.floor(precision)))
  const unit = 10 ** (3 - p)
  const totalUnits = Math.floor(ms / unit)
  const frac = totalUnits % 10 ** p
  const totalSec = Math.floor(totalUnits / 10 ** p)
  const s = totalSec % 60
  const m = Math.floor(totalSec / 60) % 60
  const h = Math.floor(totalSec / 3600)
  const sec = String(s).padStart(2, '0') + (p ? `.${String(frac).padStart(p, '0')}` : '')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

export interface LapStats {
  count: number
  /** 總和（ms） */
  total: number
  mean: number
  /** 樣本標準差（n − 1）；少於 2 筆時 0 */
  stdDev: number
  min: number
  max: number
  /** 超過目標的筆數（沒有目標時 0） */
  overTarget: number
}

/** 分段統計；沒有資料時各項為 0 */
export function lapStats(durations: readonly number[], target?: number): LapStats {
  const n = durations.length
  if (!n) return { count: 0, total: 0, mean: 0, stdDev: 0, min: 0, max: 0, overTarget: 0 }
  let total = 0
  let min = Infinity
  let max = -Infinity
  for (const d of durations) {
    total += d
    if (d < min) min = d
    if (d > max) max = d
  }
  const mean = total / n
  let sq = 0
  for (const d of durations) sq += (d - mean) ** 2
  const stdDev = n > 1 ? Math.sqrt(sq / (n - 1)) : 0
  const overTarget = target !== undefined && target > 0 ? durations.filter((d) => d > target).length : 0
  return { count: n, total, mean, stdDev, min, max, overTarget }
}
