/**
 * 噪音暴露劑量：依各作業段落的音壓級（dBA）與時間累計劑量，換算八小時時量平均音壓級（TWA）。
 * 預設以 90 dBA 為八小時容許值、5 dB 交換率；任何時間不得超過 ceiling（預設 115 dBA）。
 */

export interface NoiseSegment {
  /** 作業或地點 */
  label?: string
  /** 音壓級 dBA */
  level: number
  /** 暴露分鐘 */
  minutes: number
}

export interface NoiseOptions {
  /** 八小時容許音壓級 */
  criterion?: number
  /** 交換率（dB） */
  exchange?: number
  /** 低於這個音壓級不列入劑量 */
  cutoff?: number
  /** 任何時間不得超過的音壓級 */
  ceiling?: number
  /** 行動值（劑量比例），達到時要實施聽力保護 */
  actionDose?: number
}

export type NoiseLevel = 'ok' | 'action' | 'over' | 'ceiling'

export interface NoiseResult {
  /** 劑量（1 = 100%） */
  dose: number
  /** 劑量百分比，取一位小數 */
  pct: number
  /** 八小時時量平均音壓級；沒有列入的暴露時為 null */
  twa: number | null
  totalMinutes: number
  level: NoiseLevel
  /** 各段落的劑量（與輸入順序相同） */
  segments: number[]
}

export interface NoiseRecord {
  id: string
  at: number
  worker: string
  segments: NoiseSegment[]
  dose: number
  pct: number
  twa: number | null
  level: NoiseLevel
  by?: string
}

export type NoiseRejectKind = 'noLevel' | 'noMinutes' | 'noWorker' | 'noSegments'

const DEFAULTS = { criterion: 90, exchange: 5, cutoff: 80, ceiling: 115, actionDose: 0.5 }
const round1 = (n: number) => Math.round(n * 10) / 10

/** 某音壓級的容許暴露時間（小時） */
export function noiseAllowedHours(level: number, opts: NoiseOptions = {}): number {
  const { criterion, exchange } = { ...DEFAULTS, ...opts }
  return 8 / 2 ** ((level - criterion) / exchange)
}

/** 累計劑量與 TWA */
export function noiseDose(segments: readonly NoiseSegment[], opts: NoiseOptions = {}): NoiseResult {
  const o = { ...DEFAULTS, ...opts }
  const each = segments.map((s) => (s.level < o.cutoff || s.minutes <= 0 ? 0 : s.minutes / 60 / noiseAllowedHours(s.level, o)))
  const dose = each.reduce((a, d) => a + d, 0)
  const twa = dose > 0 ? round1(o.criterion + (o.exchange / Math.log10(2)) * Math.log10(dose)) : null
  const overCeiling = segments.some((s) => s.minutes > 0 && s.level > o.ceiling)
  const level: NoiseLevel = overCeiling ? 'ceiling' : dose > 1 ? 'over' : dose >= o.actionDose ? 'action' : 'ok'
  return {
    dose,
    pct: round1(dose * 100),
    twa,
    totalMinutes: segments.reduce((a, s) => a + Math.max(0, s.minutes), 0),
    level,
    segments: each,
  }
}

/** 在某音壓級下還能暴露幾分鐘才到 100% 劑量（已超過時為 0；低於 cutoff 為 Infinity） */
export function noiseMinutesLeft(level: number, usedDose: number, opts: NoiseOptions = {}): number {
  const o = { ...DEFAULTS, ...opts }
  if (level > o.ceiling) return 0
  if (level < o.cutoff) return Infinity
  const left = 1 - usedDose
  if (left <= 0) return 0
  return Math.floor(left * noiseAllowedHours(level, o) * 60)
}

/** 新增段落前檢查 */
export function checkNoiseSegment(seg: { level?: number | null; minutes?: number | null }): NoiseRejectKind | null {
  if (typeof seg.level !== 'number' || !Number.isFinite(seg.level) || seg.level <= 0) return 'noLevel'
  if (typeof seg.minutes !== 'number' || !Number.isFinite(seg.minutes) || seg.minutes <= 0) return 'noMinutes'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個紀錄編號：ND-年月日-流水號 */
export function nextNoiseId(records: readonly NoiseRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `ND-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
