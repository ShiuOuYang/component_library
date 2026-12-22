/**
 * KPI 卡片的計算：是否達標、期間進度、連續幾期、差異的寫法
 */
import type { KpiStatus } from '../ChptKpiCard.vue'

export interface KpiGoal {
  target?: number | null
  /** [接近, 達標]；給了就不看 target */
  thresholds?: [number, number] | null
  /** 不良率、停機時間這類越低越好的設 false */
  higherIsBetter?: boolean
}

/** 是否達標：thresholds [接近, 達標] 優先，其次只看 target；都沒有時為 null */
export function kpiStatus(value: number, { target, thresholds, higherIsBetter = true }: KpiGoal): KpiStatus | null {
  const reach = (goal: number) => (higherIsBetter ? value >= goal : value <= goal)
  if (thresholds) {
    const [near, good] = thresholds
    return reach(good) ? 'good' : reach(near) ? 'warning' : 'critical'
  }
  if (target === null || target === undefined) return null
  return reach(target) ? 'good' : 'critical'
}

export interface KpiPace {
  /** 到現在應該有多少：目標 × 已過的比例 */
  expected: number
  /** 照目前的速度，期末會到多少；剛開始（不到 5%）時推估不準，為 null */
  projected: number | null
  status: KpiStatus
  /** 結果已定：期間結束、已經達標，或（越低越好時）已經超過上限 */
  settled: boolean
}

/**
 * 期間累計值的進度（今日產量、本月停機時數）
 * @description 拿「到現在應該有多少」來判定，不拿期末的目標：早上十點的產量當然還沒到全天的目標
 * @param options.elapsed 期間已經過了多少（0–1）
 * @param options.tolerance 差多少以內算「略微落後」；有 thresholds 時改用門檻 × 已過的比例
 */
export function kpiPace(value: number, options: KpiGoal & { elapsed: number; tolerance?: number }): KpiPace | null {
  const { target, thresholds, higherIsBetter = true, elapsed, tolerance = 0.05 } = options
  if (target === null || target === undefined || !(target > 0) || !(elapsed >= 0)) return null
  const e = Math.min(1, elapsed)
  const expected = target * e
  const projected = e >= 0.05 ? value / e : null
  const settled = e >= 1 || (higherIsBetter ? value >= target : value > target)
  if (settled) return { expected, projected, settled, status: kpiStatus(value, options) as KpiStatus }
  const near = expected * (higherIsBetter ? 1 - tolerance : 1 + tolerance)
  const now: [number, number] = thresholds ? [thresholds[0] * e, thresholds[1] * e] : [near, expected]
  return { expected, projected, settled, status: kpiStatus(value, { thresholds: now, higherIsBetter }) as KpiStatus }
}

export interface KpiStreak {
  /** true 為連續達標，false 為連續未達標 */
  hit: boolean
  count: number
}

/** 最近連續幾期達標（或未達標）；中間缺資料就中斷，不到 2 期為 null */
export function kpiStreak(values: readonly (number | null)[], goal: KpiGoal): KpiStreak | null {
  const hits = values.map((v) => (v === null ? null : kpiStatus(v, goal)))
  const last = hits[hits.length - 1]
  if (!last) return null
  const hit = last === 'good'
  let count = 0
  for (let i = hits.length - 1; i >= 0 && hits[i] && (hits[i] === 'good') === hit; i--) count++
  return count >= 2 ? { hit, count } : null
}

/** 與基準的變化；percent 為相對變化（%），基準為 0 時沒有百分比可言 */
export function kpiChange(value: number | null, base: number | null | undefined, mode: 'percent' | 'absolute'): number | null {
  if (value === null || base === null || base === undefined || !Number.isFinite(base)) return null
  if (mode === 'absolute') return value - base
  return base === 0 ? null : ((value - base) / Math.abs(base)) * 100
}

/** 四捨五入到指定位數（遠離零；避開 1.005 這種二進位誤差） */
export function roundHalfUp(n: number, digits: number): number {
  const f = 10 ** digits
  return (Math.sign(n) * Math.round(Number((Math.abs(n) * f).toPrecision(15)))) / f
}

/** 小數位數（最多 4 位） */
export function kpiDecimals(n: number): number {
  const text = String(Number(n.toPrecision(12)))
  const dot = text.indexOf('.')
  return dot < 0 || text.includes('e') ? 0 : Math.min(4, text.length - dot - 1)
}
