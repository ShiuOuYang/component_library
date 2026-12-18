/**
 * 氣體偵測器功能測試（bump test）：通入標準氣體，各感測器讀值與標準濃度的偏差在容許範圍內、警報有響才算通過。
 * 每台偵測器在 intervalHours 內要測過一次才能使用，校正逾期則不能使用。
 */

export interface GbSensor {
  /** 例如 O2、LEL、CO、H2S */
  id: string
  label: string
  unit: string
  /** 標準氣體濃度 */
  span: number
}

export interface GbDetector {
  /** 序號 */
  id: string
  name: string
  sensors: GbSensor[]
  /** 下次校正期限 */
  calDueAt?: number
}

export interface GbRecord {
  id: string
  at: number
  detector: string
  readings: Record<string, number>
  /** 聲光警報有作動 */
  alarm: boolean
  pass: boolean
  /** 偏差超出容許範圍的感測器 */
  failed: string[]
  by?: string
}

export type GbState = 'ok' | 'due' | 'failed' | 'calDue'
export type GbRejectKind = 'unknownDetector' | 'calDue' | 'incomplete'

const HOUR = 3_600_000
const norm = (s: string) => s.trim().toUpperCase()

export function findGbDetector(detectors: readonly GbDetector[], code: string): GbDetector | null {
  const c = norm(code)
  return detectors.find((d) => norm(d.id) === c) ?? null
}

/** 讀值相對標準濃度的偏差（0.1 = +10%） */
export function gbDeviation(span: number, reading: number): number {
  return span === 0 ? 0 : Math.round(((reading - span) / span) * 1000) / 1000
}

/** 判定一次測試；tolerance 為允許的偏差比例 */
export function gbEvaluate(detector: GbDetector, readings: Record<string, number>, alarm: boolean, tolerance = 0.1): { pass: boolean; failed: string[]; missing: string[] } {
  const missing = detector.sensors.filter((s) => typeof readings[s.id] !== 'number' || !Number.isFinite(readings[s.id])).map((s) => s.id)
  const failed = detector.sensors
    .filter((s) => !missing.includes(s.id) && Math.abs(gbDeviation(s.span, readings[s.id])) > tolerance + 1e-9)
    .map((s) => s.id)
  return { pass: !missing.length && !failed.length && alarm, failed, missing }
}

export function lastGbTest(records: readonly GbRecord[], detector: string): GbRecord | null {
  let best: GbRecord | null = null
  for (const r of records) if (r.detector === detector && (!best || r.at >= best.at)) best = r
  return best
}

/** 偵測器目前能不能用 */
export function gbState(detector: GbDetector, records: readonly GbRecord[], now = Date.now(), intervalHours = 24): GbState {
  if (detector.calDueAt !== undefined && now > detector.calDueAt) return 'calDue'
  const last = lastGbTest(records, detector.id)
  if (!last || now - last.at > intervalHours * HOUR) return 'due'
  return last.pass ? 'ok' : 'failed'
}

export function checkGbTest(detector: GbDetector | null, readings: Record<string, number>, now = Date.now()): GbRejectKind | null {
  if (!detector) return 'unknownDetector'
  if (detector.calDueAt !== undefined && now > detector.calDueAt) return 'calDue'
  if (detector.sensors.some((s) => typeof readings[s.id] !== 'number' || !Number.isFinite(readings[s.id]))) return 'incomplete'
  return null
}

/** 各狀態台數 */
export function gbSummary(detectors: readonly GbDetector[], records: readonly GbRecord[], now = Date.now(), intervalHours = 24): Record<GbState, number> {
  const out: Record<GbState, number> = { ok: 0, due: 0, failed: 0, calDue: 0 }
  for (const d of detectors) out[gbState(d, records, now, intervalHours)]++
  return out
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個測試編號：BT-年月日-流水號 */
export function nextGbId(records: readonly GbRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `BT-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
