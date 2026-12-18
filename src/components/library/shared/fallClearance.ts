/**
 * 墜落淨空距離：使用全身背負式安全帶時，掛點下方需要多少淨空才不會撞到下層地面或障礙物。
 * 自由落下 = 繫索長度 + D 環高度 − 掛點離作業面高度（不小於 0）；自動捲揚式（SRL）用器材標示的鎖止距離。
 * 所需淨空（從作業面往下）= 自由落下 + 緩衝伸長 + 背帶伸長 + 安全餘裕 + 擺盪下降。
 * 擺盪下降 = R − √(R² − 水平偏移²)，R 為掛點到 D 環的繩長。自由落下超過 1.8 m 即不符合。
 */

export type FallDevice = 'lanyard' | 'srl'

export interface FallInput {
  device: FallDevice
  /** 掛點離作業面高度 m（低於腳下為負值） */
  anchorHeight: number
  /** 繫索長度 m（lanyard） */
  lanyard?: number
  /** 緩衝伸長 m；預設 lanyard 1.07、srl 0.6 */
  deceleration?: number
  /** SRL 鎖止前的自由落下 m，預設 0.6 */
  srlFreeFall?: number
  /** D 環離腳底高度 m，預設 1.5 */
  dRing?: number
  /** 背帶伸長 m，預設 0.3 */
  stretch?: number
  /** 安全餘裕 m，預設 1 */
  margin?: number
  /** 與掛點的水平偏移 m */
  offset?: number
}

export interface FallResult {
  freeFall: number
  deceleration: number
  stretch: number
  margin: number
  swing: number
  /** 所需淨空（作業面以下）m */
  required: number
}

export type FallIssue = 'freeFallOver' | 'insufficient' | 'anchorBelowDRing' | 'swing'
export type FallRejectKind = 'noAnchor' | 'noLanyard' | 'noAvailable'

export const FALL_MAX_FREE_FALL = 1.8
/** 會讓評估不合格的問題；其餘為警示 */
export const FALL_BLOCKING: readonly FallIssue[] = ['freeFallOver', 'insufficient']
export const FALL_DEFAULTS = { dRing: 1.5, stretch: 0.3, margin: 1, lanyardDecel: 1.07, srlDecel: 0.6, srlFreeFall: 0.6 } as const

const r2 = (n: number) => Math.round(n * 100) / 100

/** 計算淨空需求 */
export function fallClearance(input: FallInput): FallResult {
  const dRing = input.dRing ?? FALL_DEFAULTS.dRing
  const stretch = input.stretch ?? FALL_DEFAULTS.stretch
  const margin = input.margin ?? FALL_DEFAULTS.margin
  const srl = input.device === 'srl'
  const deceleration = input.deceleration ?? (srl ? FALL_DEFAULTS.srlDecel : FALL_DEFAULTS.lanyardDecel)
  const below = Math.max(0, dRing - input.anchorHeight)
  const freeFall = srl ? (input.srlFreeFall ?? FALL_DEFAULTS.srlFreeFall) + below : Math.max(0, (input.lanyard ?? 0) + dRing - input.anchorHeight)
  // 擺盪：R 為掛點到 D 環（站立時）的距離
  const offset = Math.abs(input.offset ?? 0)
  let swing = 0
  if (offset > 0) {
    const rise = Math.max(0, input.anchorHeight - dRing)
    const reach = srl ? Math.hypot(rise, offset) : Math.max(input.lanyard ?? 0, Math.hypot(rise, offset))
    swing = reach - Math.sqrt(Math.max(0, reach * reach - offset * offset))
  }
  return {
    freeFall: r2(freeFall),
    deceleration,
    stretch,
    margin,
    swing: r2(swing),
    required: r2(freeFall + deceleration + stretch + margin + swing),
  }
}

/** 問題清單；available 為作業面到下層地面或障礙物的距離 */
export function fallIssues(input: FallInput, result: FallResult, available?: number | null): FallIssue[] {
  const out: FallIssue[] = []
  if (result.freeFall > FALL_MAX_FREE_FALL) out.push('freeFallOver')
  if (typeof available === 'number' && available < result.required) out.push('insufficient')
  if (input.anchorHeight < (input.dRing ?? FALL_DEFAULTS.dRing)) out.push('anchorBelowDRing')
  if (result.swing > 0) out.push('swing')
  return out
}

/** 計算前檢查 */
export function checkFallInput(input: Partial<FallInput>, available?: number | null): FallRejectKind | null {
  if (typeof input.anchorHeight !== 'number' || !Number.isFinite(input.anchorHeight)) return 'noAnchor'
  if (input.device !== 'srl' && !(typeof input.lanyard === 'number' && input.lanyard > 0)) return 'noLanyard'
  if (available !== undefined && !(typeof available === 'number' && available > 0)) return 'noAvailable'
  return null
}

export interface FallRecord {
  id: string
  at: number
  location: string
  worker?: string
  input: FallInput
  result: FallResult
  available: number
  issues: FallIssue[]
  pass: boolean
  by?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個評估編號：FC-年月日-流水號 */
export function nextFallId(records: readonly FallRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `FC-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
