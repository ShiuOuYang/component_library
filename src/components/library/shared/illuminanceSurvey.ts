/**
 * 照度量測：在區域內以網格多點量測照度（lux），算出平均、最低、最高與均勻度（最低 ÷ 平均），
 * 與作業類別的平均照度與均勻度要求比對。預設類別的數值僅供參考，請依適用法規或公司標準調整。
 */

export interface IlStandard {
  id: string
  label: string
  /** 平均照度要求（lux） */
  lux: number
  /** 均勻度要求（最低 ÷ 平均） */
  uniformity: number
}

export interface IlStats {
  avg: number
  min: number
  max: number
  /** 最低 ÷ 平均，取兩位小數 */
  uniformity: number
}

export interface IlResult extends IlStats {
  avgOk: boolean
  uniformityOk: boolean
  pass: boolean
  /** 低於平均照度要求的點（索引） */
  low: number[]
}

export interface IlSurvey {
  id: string
  at: number
  area: string
  standard: string
  rows: number
  cols: number
  values: number[]
  avg: number
  min: number
  uniformity: number
  pass: boolean
  note?: string
  by?: string
}

export type IlRejectKind = 'noArea' | 'noStandard' | 'incomplete'

/** 預設作業類別 id（名稱來自語系 illuminanceSurvey.defaultStandards） */
export const DEFAULT_IL_STANDARDS = [
  { id: 'storage', lux: 150, uniformity: 0.4 },
  { id: 'general', lux: 300, uniformity: 0.5 },
  { id: 'fine', lux: 500, uniformity: 0.6 },
  { id: 'precision', lux: 750, uniformity: 0.7 },
  { id: 'inspection', lux: 1000, uniformity: 0.7 },
] as const
export type DefaultIlStandardId = (typeof DEFAULT_IL_STANDARDS)[number]['id']

/** 統計；沒有有效值時全為 0 */
export function ilStats(values: readonly (number | null | undefined)[]): IlStats {
  const v = values.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0)
  if (!v.length) return { avg: 0, min: 0, max: 0, uniformity: 0 }
  const avg = v.reduce((a, b) => a + b, 0) / v.length
  const min = Math.min(...v)
  return { avg: Math.round(avg), min, max: Math.max(...v), uniformity: avg > 0 ? Math.round((min / avg) * 100) / 100 : 0 }
}

/** 與作業類別比對 */
export function ilEvaluate(values: readonly (number | null | undefined)[], std: Pick<IlStandard, 'lux' | 'uniformity'>): IlResult {
  const s = ilStats(values)
  const avgOk = s.avg >= std.lux
  const uniformityOk = s.uniformity >= std.uniformity
  const low: number[] = []
  values.forEach((x, i) => {
    if (typeof x === 'number' && x < std.lux) low.push(i)
  })
  return { ...s, avgOk, uniformityOk, pass: avgOk && uniformityOk, low }
}

/** 記錄前檢查 */
export function checkIlSurvey(area: string, std: IlStandard | undefined, values: readonly (number | null | undefined)[]): IlRejectKind | null {
  if (!area.trim()) return 'noArea'
  if (!std) return 'noStandard'
  if (!values.length || values.some((x) => typeof x !== 'number' || !Number.isFinite(x) || x < 0)) return 'incomplete'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個量測編號：IL-年月日-流水號 */
export function nextIlId(surveys: readonly IlSurvey[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `IL-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const s of surveys) if (s.id.startsWith(prefix)) n = Math.max(n, Number(s.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
