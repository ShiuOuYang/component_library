/**
 * 聽力閾值偏移（Standard Threshold Shift）：比較年度聽力檢查與基準聽力圖，
 * 任一耳在 2000、3000、4000 Hz 的平均閾值比基準升高達 sts dB（預設 10）即為閾值偏移；
 * 偏移且該耳目前平均達 recordable dB（預設 25）時列為需記錄的聽力損失。
 */

export const HEARING_FREQS = [500, 1000, 2000, 3000, 4000, 6000, 8000] as const
export type HearingFreq = (typeof HEARING_FREQS)[number]
/** 判斷閾值偏移用的頻率 */
export const STS_FREQS: readonly HearingFreq[] = [2000, 3000, 4000]

export type Ear = 'left' | 'right'
export const EARS: readonly Ear[] = ['right', 'left']

/** 聽力圖：各耳各頻率的聽閾 dB HL */
export type Audiogram = Record<Ear, Partial<Record<HearingFreq, number>>>

export interface HearingTest {
  id: string
  person: string
  at: number
  audiogram: Audiogram
  /** 是否作為（新的）基準 */
  baseline?: boolean
  /** 記錄當下與基準比較的結果（作為基準的那筆沒有） */
  shift?: HearingShiftResult
  by?: string
}

export interface EarShift {
  /** 基準在 2k/3k/4k 的平均 */
  base: number | null
  /** 本次在 2k/3k/4k 的平均 */
  avg: number | null
  /** 平均升高 dB */
  shift: number | null
  sts: boolean
  recordable: boolean
}

export type HearingShiftResult = Record<Ear, EarShift> & { sts: boolean; recordable: boolean }

const r1 = (v: number) => Math.round(v * 10) / 10

/** 2k/3k/4k 平均；任一頻率缺值時為 null */
export function stsAverage(levels: Partial<Record<HearingFreq, number>>): number | null {
  const vs = STS_FREQS.map((f) => levels[f])
  if (vs.some((v) => typeof v !== 'number')) return null
  return r1((vs as number[]).reduce((a, b) => a + b, 0) / vs.length)
}

/** 比較本次與基準 */
export function hearingShift(baseline: Audiogram, current: Audiogram, opts: { sts?: number; recordable?: number } = {}): HearingShiftResult {
  const stsDb = opts.sts ?? 10
  const recDb = opts.recordable ?? 25
  const ear = (e: Ear): EarShift => {
    const base = stsAverage(baseline[e])
    const avg = stsAverage(current[e])
    const shift = base !== null && avg !== null ? r1(avg - base) : null
    const sts = shift !== null && shift >= stsDb
    return { base, avg, shift, sts, recordable: sts && avg !== null && avg >= recDb }
  }
  const right = ear('right')
  const left = ear('left')
  return { right, left, sts: right.sts || left.sts, recordable: right.recordable || left.recordable }
}

/** 某人目前的基準：最近一筆標記 baseline 的紀錄，沒有則用最早一筆 */
export function hearingBaseline(tests: readonly HearingTest[], person: string): HearingTest | undefined {
  const mine = tests.filter((t) => t.person === person).sort((a, b) => a.at - b.at)
  const marked = mine.filter((t) => t.baseline)
  return marked[marked.length - 1] ?? mine[0]
}

export type HearingRejectKind = 'noPerson' | 'incomplete' | 'outOfRange'

/** 檢查聽力圖：兩耳的 2k/3k/4k 必填，數值需在 -10 ~ 120 dB */
export function checkAudiogram(a: Audiogram): 'incomplete' | 'outOfRange' | null {
  for (const e of EARS) {
    for (const f of HEARING_FREQS) {
      const v = a[e][f]
      if (v !== undefined && (!Number.isFinite(v) || v < -10 || v > 120)) return 'outOfRange'
    }
    if (STS_FREQS.some((f) => typeof a[e][f] !== 'number')) return 'incomplete'
  }
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個檢查編號：HR-年月日-流水號 */
export function nextHearingId(tests: readonly HearingTest[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `HR-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const t of tests) if (t.id.startsWith(prefix)) n = Math.max(n, Number(t.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
