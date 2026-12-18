/**
 * 化學品暴露評估：把一個班次內各段採樣（濃度 × 分鐘）換算成 8 小時時量平均（TWA = Σ(C × T) ÷ 480），
 * 對照容許濃度（PEL）；15 分鐘以內的短時間採樣另外對照短時間時量平均容許濃度（STEL），任何一筆超過最高容許濃度（Ceiling）即判定超標。
 * 多種化學品有相加效應時，以 Σ(TWA ÷ PEL) 判定，大於 1 即超標。未採樣的時間視為 0。
 */

export interface ChemLimit {
  id: string
  name: string
  /** 8 小時時量平均容許濃度 */
  pel: number
  /** 短時間（15 分鐘）時量平均容許濃度 */
  stel?: number
  /** 最高容許濃度 */
  ceiling?: number
  /** 單位，預設 ppm */
  unit?: string
}

export interface ChemSample {
  id: string
  chemical: string
  /** 濃度 */
  conc: number
  /** 採樣分鐘數 */
  minutes: number
  at: number
  by?: string
}

export type ChemLevel = 'ok' | 'action' | 'over'
export type ChemExposureRejectKind = 'noChemical' | 'noConc' | 'noMinutes' | 'overShift'

export interface ChemResult {
  chemical: ChemLimit
  /** 已採樣分鐘數 */
  minutes: number
  /** 8 小時時量平均 */
  twa: number
  /** TWA ÷ PEL */
  ratio: number
  /** 15 分鐘以內採樣的最高濃度 */
  peak: number | null
  stelOver: boolean
  ceilingOver: boolean
  level: ChemLevel
}

/** 行動基準：達容許濃度的一半 */
export const CHEM_ACTION_RATIO = 0.5
/** 短時間採樣的上限分鐘數 */
export const CHEM_STEL_MINUTES = 15

/** 依 TWA ÷ PEL 與 STEL／Ceiling 判斷等級 */
export function chemLevel(ratio: number, stelOver = false, ceilingOver = false, actionRatio = CHEM_ACTION_RATIO): ChemLevel {
  if (ratio > 1 || stelOver || ceilingOver) return 'over'
  return ratio >= actionRatio ? 'action' : 'ok'
}

/** 某化學品的評估結果；沒有採樣時為 null */
export function chemResult(limit: ChemLimit, samples: readonly ChemSample[], averaging = 480, actionRatio = CHEM_ACTION_RATIO): ChemResult | null {
  const mine = samples.filter((s) => s.chemical === limit.id)
  if (!mine.length) return null
  let ct = 0
  let minutes = 0
  let peak: number | null = null
  let ceilingOver = false
  for (const s of mine) {
    ct += s.conc * s.minutes
    minutes += s.minutes
    if (s.minutes <= CHEM_STEL_MINUTES) peak = peak === null ? s.conc : Math.max(peak, s.conc)
    if (limit.ceiling !== undefined && s.conc > limit.ceiling) ceilingOver = true
  }
  const twa = ct / averaging
  const ratio = limit.pel > 0 ? twa / limit.pel : 0
  const stelOver = limit.stel !== undefined && peak !== null && peak > limit.stel
  return { chemical: limit, minutes, twa, ratio, peak, stelOver, ceilingOver, level: chemLevel(ratio, stelOver, ceilingOver, actionRatio) }
}

/** 相加效應指數 Σ(TWA ÷ PEL) */
export function chemMixture(results: readonly ChemResult[]): number {
  return results.reduce((sum, r) => sum + r.ratio, 0)
}

/** 新增採樣前檢查；某化學品累計分鐘不能超過一個班 */
export function checkChemSample(chemical: ChemLimit | undefined, conc: number | null | undefined, minutes: number | null | undefined, samples: readonly ChemSample[], shiftMinutes = 480): ChemExposureRejectKind | null {
  if (!chemical) return 'noChemical'
  if (typeof conc !== 'number' || !Number.isFinite(conc) || conc < 0) return 'noConc'
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) return 'noMinutes'
  const used = samples.filter((s) => s.chemical === chemical.id).reduce((sum, s) => sum + s.minutes, 0)
  if (used + minutes > shiftMinutes) return 'overShift'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個採樣編號：CE-年月日-流水號 */
export function nextChemId(samples: readonly ChemSample[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `CE-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const s of samples) if (s.id.startsWith(prefix)) n = Math.max(n, Number(s.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
