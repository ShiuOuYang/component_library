/**
 * NIOSH 修訂抬舉公式（公制）：建議重量上限 RWL = 23 kg × HM × VM × DM × AM × FM × CM，
 * 抬舉指數 LI = 負重 ÷ RWL。超出公式適用範圍的係數為 0。
 */

/** 握持：良好、普通、不良 */
export type LiftCoupling = 'good' | 'fair' | 'poor'
/** 連續作業時間：1 小時內、2 小時內、8 小時內 */
export type LiftDuration = 'short' | 'moderate' | 'long'
export type LiftRisk = 'low' | 'moderate' | 'high'
export type LiftFactor = 'hm' | 'vm' | 'dm' | 'am' | 'fm' | 'cm'

/** 手的位置：水平距離 h（cm，兩腳踝中點到手）、垂直高度 v（cm，離地）、扭轉角度 a（度） */
export interface LiftPoint {
  h: number
  v: number
  a: number
}

export interface LiftTask {
  /** 負重（kg） */
  load: number
  origin: LiftPoint
  dest: LiftPoint
  /** 每分鐘抬舉次數 */
  freq: number
  duration: LiftDuration
  coupling: LiftCoupling
  /** 終點需要精準放置時也要評估終點 */
  destControl?: boolean
}

export type LiftMultipliers = Record<LiftFactor, number>

export interface LiftPointResult {
  rwl: number
  /** RWL 為 0 時為 Infinity */
  li: number
  multipliers: LiftMultipliers
  /** 係數最小、最該改善的項目 */
  limiting: LiftFactor
  /** 超出適用範圍（係數為 0）的項目 */
  outside: LiftFactor[]
}

export interface LiftResult {
  origin: LiftPointResult
  dest: LiftPointResult | null
  /** 起點與終點取較大的 LI */
  li: number
  rwl: number
  risk: LiftRisk
}

export const LIFT_FACTORS: readonly LiftFactor[] = ['hm', 'vm', 'dm', 'am', 'fm', 'cm']
export const LIFT_LOAD_CONSTANT = 23

/** 頻率係數表：[每分鐘次數, 1h V<75, 1h V≥75, 2h V<75, 2h V≥75, 8h V<75, 8h V≥75] */
const FM_TABLE: readonly (readonly number[])[] = [
  [0.2, 1.0, 1.0, 0.95, 0.95, 0.85, 0.85],
  [0.5, 0.97, 0.97, 0.92, 0.92, 0.81, 0.81],
  [1, 0.94, 0.94, 0.88, 0.88, 0.75, 0.75],
  [2, 0.91, 0.91, 0.84, 0.84, 0.65, 0.65],
  [3, 0.88, 0.88, 0.79, 0.79, 0.55, 0.55],
  [4, 0.84, 0.84, 0.72, 0.72, 0.45, 0.45],
  [5, 0.8, 0.8, 0.6, 0.6, 0.35, 0.35],
  [6, 0.75, 0.75, 0.5, 0.5, 0.27, 0.27],
  [7, 0.7, 0.7, 0.42, 0.42, 0.22, 0.22],
  [8, 0.6, 0.6, 0.35, 0.35, 0.18, 0.18],
  [9, 0.52, 0.52, 0.3, 0.3, 0, 0.15],
  [10, 0.45, 0.45, 0.26, 0.26, 0, 0.13],
  [11, 0.41, 0.41, 0, 0.23, 0, 0],
  [12, 0.37, 0.37, 0, 0.21, 0, 0],
  [13, 0, 0.34, 0, 0, 0, 0],
  [14, 0, 0.31, 0, 0, 0, 0],
  [15, 0, 0.28, 0, 0, 0, 0],
]
const DURATION_COL: Record<LiftDuration, number> = { short: 1, moderate: 3, long: 5 }

const r3 = (n: number) => Math.round(n * 1000) / 1000

export function liftHm(h: number): number {
  if (h <= 25) return 1
  return h > 63 ? 0 : r3(25 / h)
}
export function liftVm(v: number): number {
  if (v < 0 || v > 175) return 0
  return r3(1 - 0.003 * Math.abs(v - 75))
}
export function liftDm(d: number): number {
  if (d <= 25) return 1
  return d > 175 ? 0 : r3(0.82 + 4.5 / d)
}
export function liftAm(a: number): number {
  if (a <= 0) return 1
  return a > 135 ? 0 : r3(1 - 0.0032 * a)
}
/** 查頻率係數；介於表格之間時取較高頻率那一列（保守） */
export function liftFm(freq: number, duration: LiftDuration, originV: number): number {
  const row = FM_TABLE.find((r) => freq <= r[0])
  if (!row) return 0
  return row[DURATION_COL[duration] + (originV >= 75 ? 1 : 0)]
}
export function liftCm(coupling: LiftCoupling, v: number): number {
  if (coupling === 'good') return 1
  if (coupling === 'poor') return 0.9
  return v < 75 ? 0.95 : 1
}

function evalPoint(task: LiftTask, p: LiftPoint): LiftPointResult {
  const multipliers: LiftMultipliers = {
    hm: liftHm(p.h),
    vm: liftVm(p.v),
    dm: liftDm(Math.abs(task.origin.v - task.dest.v)),
    am: liftAm(p.a),
    fm: liftFm(task.freq, task.duration, task.origin.v),
    cm: liftCm(task.coupling, p.v),
  }
  const rwl = Math.round(LIFT_FACTORS.reduce((acc, f) => acc * multipliers[f], LIFT_LOAD_CONSTANT) * 100) / 100
  const li = rwl > 0 ? Math.round((task.load / rwl) * 100) / 100 : Infinity
  let limiting: LiftFactor = 'hm'
  for (const f of LIFT_FACTORS) if (multipliers[f] < multipliers[limiting]) limiting = f
  return { rwl, li, multipliers, limiting, outside: LIFT_FACTORS.filter((f) => multipliers[f] === 0) }
}

export function liftRisk(li: number, limits: { moderate: number; high: number } = { moderate: 1, high: 3 }): LiftRisk {
  return li > limits.high ? 'high' : li > limits.moderate ? 'moderate' : 'low'
}

/** 評估一項抬舉作業 */
export function liftingIndex(task: LiftTask, limits?: { moderate: number; high: number }): LiftResult {
  const origin = evalPoint(task, task.origin)
  const dest = task.destControl ? evalPoint(task, task.dest) : null
  const worst = dest && dest.li > origin.li ? dest : origin
  return { origin, dest, li: worst.li, rwl: worst.rwl, risk: liftRisk(worst.li, limits) }
}

export interface LiftAssessment {
  id: string
  at: number
  name: string
  task: LiftTask
  li: number
  rwl: number
  risk: LiftRisk
  by?: string
}

export type LiftRejectKind = 'noName' | 'noLoad' | 'noFreq'

export function checkLiftTask(name: string, task: LiftTask): LiftRejectKind | null {
  if (!name.trim()) return 'noName'
  if (!(task.load > 0)) return 'noLoad'
  if (!(task.freq > 0)) return 'noFreq'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個評估編號：LI-年月日-流水號 */
export function nextLiftId(list: readonly LiftAssessment[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `LI-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of list) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(2, '0')
}
