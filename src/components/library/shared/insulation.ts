/**
 * 絕緣電阻量測（IEEE 43）：讀值修正到 40°C、計算極化指數 PI（10 分／1 分）與介質吸收比 DAR（1 分／30 秒），
 * 並與繞組型式對應的最低絕緣電阻比較。
 */

/** random：散繞線圈或 1 kV 以下；form：成型線圈；legacy：舊式繞組（最低值 kV + 1） */
export type WindingType = 'random' | 'form' | 'legacy'
export const WINDING_TYPES: readonly WindingType[] = ['random', 'form', 'legacy']

export interface InsulationEquipment {
  id: string
  name: string
  /** 額定電壓 V */
  ratedVoltage: number
  winding: WindingType
  /** 覆寫最低絕緣電阻 MΩ */
  minIr?: number
}

export interface InsulationReadings {
  /** 繞組溫度 °C */
  temp: number
  /** 30 秒讀值 MΩ */
  r30?: number | null
  /** 1 分鐘讀值 MΩ */
  r1: number
  /** 10 分鐘讀值 MΩ */
  r10?: number | null
}

export type InsulationVerdict = 'pass' | 'caution' | 'fail'

export interface InsulationEvaluation {
  /** 修正到 40°C 的 1 分鐘讀值 MΩ（四捨五入到 0.1） */
  r1c: number
  /** 最低絕緣電阻 MΩ */
  minIr: number
  /** 極化指數，未量 10 分鐘為 null */
  pi: number | null
  /** 介質吸收比，未量 30 秒為 null */
  dar: number | null
  /** 1 分鐘讀值（40°C）超過 5000 MΩ 時 PI 不作判定 */
  piApplicable: boolean
  /** 與上次相比下降的百分比，沒有上次紀錄為 null */
  drop: number | null
  verdict: InsulationVerdict
  /** 判定理由，依嚴重度排序 */
  reasons: InsulationReason[]
}

export type InsulationReason = 'lowIr' | 'lowPi' | 'lowDar' | 'questionableDar' | 'drop' | 'noIndex'

export interface InsulationRecord extends InsulationEvaluation {
  id: string
  equipmentId: string
  at: number
  /** 測試電壓 V */
  testVoltage: number
  readings: InsulationReadings
  by?: string
}

/** 溫度修正係數 Kt：每 10°C 電阻減半，修正到 40°C */
export function insulationTempFactor(temp: number): number {
  return Math.pow(0.5, (40 - temp) / 10)
}

/** 最低絕緣電阻 MΩ */
export function insulationMinIr(eq: Pick<InsulationEquipment, 'ratedVoltage' | 'winding' | 'minIr'>): number {
  if (eq.minIr !== undefined) return eq.minIr
  if (eq.winding === 'legacy') return Math.round((eq.ratedVoltage / 1000 + 1) * 10) / 10
  if (eq.winding === 'form' && eq.ratedVoltage > 1000) return 100
  return 5
}

/** 建議測試電壓範圍 [低, 高] V */
export function insulationTestVoltage(ratedVoltage: number): [number, number] {
  if (ratedVoltage < 1000) return [500, 500]
  if (ratedVoltage <= 2500) return [500, 1000]
  if (ratedVoltage <= 5000) return [1000, 2500]
  if (ratedVoltage <= 12000) return [2500, 5000]
  return [5000, 10000]
}

const r2 = (v: number) => Math.round(v * 100) / 100

/**
 * 判定：40°C 讀值低於最低值或 PI 低於 piMin 為不合格；沒有 PI 時以 DAR 判斷（< 1 不合格、< 1.25 需注意）；
 * 與上次相比下降超過 dropLimit% 需注意。
 */
export function insulationEvaluate(
  r: InsulationReadings,
  eq: Pick<InsulationEquipment, 'ratedVoltage' | 'winding' | 'minIr'>,
  opts: { piMin?: number; dropLimit?: number; previous?: number } = {},
): InsulationEvaluation {
  const piMin = opts.piMin ?? 2
  const dropLimit = opts.dropLimit ?? 50
  const r1c = Math.round(r.r1 * insulationTempFactor(r.temp) * 10) / 10
  const minIr = insulationMinIr(eq)
  const pi = r.r10 != null && r.r1 > 0 ? r2(r.r10 / r.r1) : null
  const dar = r.r30 != null && r.r30 > 0 ? r2(r.r1 / r.r30) : null
  const piApplicable = r1c <= 5000
  const drop = opts.previous && opts.previous > 0 ? Math.round(Math.max(0, (1 - r1c / opts.previous) * 100) * 10) / 10 : null
  const reasons: InsulationReason[] = []
  if (r1c < minIr) reasons.push('lowIr')
  if (pi !== null && piApplicable && pi < piMin) reasons.push('lowPi')
  if (pi === null && dar !== null && dar < 1) reasons.push('lowDar')
  if (pi === null && dar !== null && dar >= 1 && dar < 1.25) reasons.push('questionableDar')
  if (drop !== null && drop > dropLimit) reasons.push('drop')
  if (pi === null && dar === null && piApplicable) reasons.push('noIndex')
  const fail = reasons.some((x) => x === 'lowIr' || x === 'lowPi' || x === 'lowDar')
  const caution = reasons.some((x) => x === 'questionableDar' || x === 'drop')
  return { r1c, minIr, pi, dar, piApplicable, drop, verdict: fail ? 'fail' : caution ? 'caution' : 'pass', reasons }
}

export type InsulationRejectKind = 'noEquipment' | 'noReadings' | 'badVoltage'

/** 讀值是否可判定：需要溫度與 1 分鐘讀值，30 秒與 10 分鐘可省略但不可為負數 */
export function checkInsulationReadings(r: Partial<Record<keyof InsulationReadings, number | null>>): 'noReadings' | null {
  const num = (v: number | null | undefined) => typeof v === 'number' && Number.isFinite(v)
  if (!num(r.temp) || !num(r.r1) || (r.r1 as number) < 0) return 'noReadings'
  for (const k of ['r30', 'r10'] as const) if (r[k] != null && (!num(r[k]) || (r[k] as number) < 0)) return 'noReadings'
  return null
}

/** 每台設備最新一筆紀錄 */
export function latestInsulationRecords(records: readonly InsulationRecord[]): Map<string, InsulationRecord> {
  const m = new Map<string, InsulationRecord>()
  for (const x of records) {
    const cur = m.get(x.equipmentId)
    if (!cur || x.at > cur.at) m.set(x.equipmentId, x)
  }
  return m
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個紀錄編號：IR-年月日-流水號 */
export function nextInsulationId(records: readonly InsulationRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `IR-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const x of records) if (x.id.startsWith(prefix)) n = Math.max(n, Number(x.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
