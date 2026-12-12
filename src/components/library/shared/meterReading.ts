/**
 * meterReading - 抄表（ChptMeterReading 使用，也可在後端做同樣的檢查）
 *
 * 水、電、氣、壓縮空氣等錶頭逐一掃描抄讀數，和上次讀數相減得到用量；
 * 錶頭跑到最大值會歸零重來（rollover），用量異常偏高或讀數倒退時提醒。
 */

export interface Meter {
  id: string
  name: string
  /** 單位，例如 kWh、m³ */
  unit?: string
  /** 位置 */
  location?: string
  /** 上次讀數 */
  last?: number
  /** 上次抄表時間 */
  lastAt?: number
  /** 錶頭最大值（例如 99999）；讀數比上次小時視為歸零重來 */
  rollover?: number
  /** 倍率（比流器 CT 倍率等），用量 = 讀數差 × 倍率 */
  multiplier?: number
  /** 一次用量的上限，超過視為異常偏高 */
  maxUsage?: number
}

export interface MeterReadingEntry {
  meter: string
  at: number
  value: number
  /** 用量（已乘倍率） */
  usage: number
  /** 錶頭歸零重來 */
  rolled?: boolean
  /** 用量異常偏高 */
  high?: boolean
  remark?: string
  by?: string
}

export type MeterUsageKind = 'ok' | 'first' | 'rolled' | 'high' | 'backward'

export interface MeterUsage {
  kind: MeterUsageKind
  usage: number
  rolled: boolean
}

export interface MeterProgress {
  done: number
  total: number
  /** 用量偏高的筆數 */
  high: number
  pending: Meter[]
  complete: boolean
}

export type MeterRejectKind = 'unknown' | 'duplicate' | 'noValue' | 'backward'

const norm = (s: string): string => s.trim().toUpperCase()
const round = (n: number): number => Math.round(n * 1000) / 1000

/** 依代碼找錶（不分大小寫） */
export function findMeter(meters: readonly Meter[], code: string): Meter | null {
  const key = norm(code)
  return meters.find((m) => norm(m.id) === key) ?? null
}

/** 這一輪這個錶的讀數 */
export function findMeterReading(readings: readonly MeterReadingEntry[], meter: Meter): MeterReadingEntry | null {
  return readings.find((r) => norm(r.meter) === norm(meter.id)) ?? null
}

/** 用量：和上次讀數相減（含歸零重來）再乘倍率 */
export function meterUsage(meter: Meter, value: number): MeterUsage {
  const prev = meter.last
  if (prev === undefined) return { kind: 'first', usage: 0, rolled: false }
  let diff = value - prev
  let rolled = false
  if (diff < 0) {
    if (!meter.rollover || value > meter.rollover) return { kind: 'backward', usage: 0, rolled: false }
    diff = meter.rollover + 1 - prev + value
    rolled = true
  }
  const usage = round(diff * (meter.multiplier ?? 1))
  if (meter.maxUsage !== undefined && usage > meter.maxUsage) return { kind: 'high', usage, rolled }
  return { kind: rolled ? 'rolled' : 'ok', usage, rolled }
}

/** 抄表前的檢查 */
export function checkMeterReading(meters: readonly Meter[], readings: readonly MeterReadingEntry[], code: string, value?: number | null): MeterRejectKind | null {
  const meter = findMeter(meters, code)
  if (!meter) return 'unknown'
  if (findMeterReading(readings, meter)) return 'duplicate'
  if (value === undefined) return null
  if (value === null || !Number.isFinite(value) || value < 0) return 'noValue'
  if (meterUsage(meter, value).kind === 'backward') return 'backward'
  return null
}

/** 這一輪的進度 */
export function meterProgress(meters: readonly Meter[], readings: readonly MeterReadingEntry[]): MeterProgress {
  const pending = meters.filter((m) => !findMeterReading(readings, m))
  const done = meters.length - pending.length
  return {
    done,
    total: meters.length,
    high: readings.filter((r) => r.high).length,
    pending,
    complete: meters.length > 0 && done === meters.length,
  }
}

/** 各單位的用量合計 */
export function meterUsageTotals(meters: readonly Meter[], readings: readonly MeterReadingEntry[]): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const r of readings) {
    const unit = findMeter(meters, r.meter)?.unit ?? ''
    totals[unit] = round((totals[unit] ?? 0) + r.usage)
  }
  return totals
}
