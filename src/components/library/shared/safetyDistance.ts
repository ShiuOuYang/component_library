/**
 * 光柵（電敏防護設備）最小安全距離，依 ISO 13855：S = K × T + C。
 * T = 光柵反應時間 + 機台停止時間（含控制系統）；量測的停止時間可乘上餘裕係數。
 * 垂直進入：解析度 d ≤ 40 mm 時 C = 8 × (d − 14)（不小於 0），先以 K = 2000 mm/s 計算，
 *   結果 < 100 取 100；> 500 時改用 K = 1600 重算，但不小於 500。
 *   d > 40 mm 時只能偵測手臂或身體，K = 1600，C = 850。
 * 水平進入（偵測區與地面平行）：K = 1600，C = 1200 − 0.4 × H（不小於 850），H 為偵測區離地高度；d ≤ (H ÷ 15) + 50。
 */

export type SdApproach = 'normal' | 'parallel'

export interface SdInput {
  approach: SdApproach
  /** 光柵反應時間 ms */
  lightCurtainMs: number
  /** 機台停止時間 ms（含控制系統） */
  stopMs: number
  /** 停止時間餘裕係數（如 1.2 表示加 20%） */
  stopFactor?: number
  /** 偵測能力（解析度）mm */
  resolution: number
  /** 偵測區離地高度 mm（水平進入用） */
  height?: number
}

export interface SdResult {
  /** 總反應時間 ms */
  totalMs: number
  /** 採用的接近速度 mm/s */
  k: number
  /** 侵入距離 mm */
  c: number
  /** 最小安全距離 mm（向上取整） */
  distance: number
  /** 水平進入時，此高度允許的最大解析度 */
  maxResolution?: number
  /** 是否以下限或上限調整 */
  clamped?: 'min100' | 'min500' | 'min850'
}

export type SdIssue = 'tooClose' | 'resolutionTooCoarse' | 'heightOutOfRange'
export type SdRejectKind = 'noTime' | 'noResolution' | 'noHeight'

/** 計算前檢查 */
export function checkSdInput(input: Partial<SdInput>): SdRejectKind | null {
  const ok = (n: unknown, min = 0) => typeof n === 'number' && Number.isFinite(n) && n >= min
  if (!ok(input.lightCurtainMs) || !ok(input.stopMs) || (input.lightCurtainMs as number) + (input.stopMs as number) <= 0) return 'noTime'
  if (!ok(input.resolution) || (input.resolution as number) <= 0) return 'noResolution'
  if (input.approach === 'parallel' && !ok(input.height)) return 'noHeight'
  return null
}

/** 最小安全距離 */
export function safetyDistance(input: SdInput): SdResult {
  const totalMs = input.lightCurtainMs + input.stopMs * (input.stopFactor ?? 1)
  const t = totalMs / 1000
  if (input.approach === 'parallel') {
    const h = input.height ?? 0
    const raw = 1200 - 0.4 * h
    const c = Math.max(850, raw)
    const distance = Math.ceil(1600 * t + c)
    return { totalMs, k: 1600, c, distance, maxResolution: Math.floor(h / 15 + 50), ...(raw < 850 ? { clamped: 'min850' as const } : {}) }
  }
  if (input.resolution > 40) {
    return { totalMs, k: 1600, c: 850, distance: Math.ceil(1600 * t + 850) }
  }
  const c = Math.max(0, 8 * (input.resolution - 14))
  const s2000 = 2000 * t + c
  if (s2000 < 100) return { totalMs, k: 2000, c, distance: 100, clamped: 'min100' }
  if (s2000 <= 500) return { totalMs, k: 2000, c, distance: Math.ceil(s2000) }
  const s1600 = 1600 * t + c
  if (s1600 < 500) return { totalMs, k: 1600, c, distance: 500, clamped: 'min500' }
  return { totalMs, k: 1600, c, distance: Math.ceil(s1600) }
}

/** 實際安裝距離與條件的問題 */
export function sdIssues(input: SdInput, result: SdResult, actual?: number | null): SdIssue[] {
  const out: SdIssue[] = []
  if (typeof actual === 'number' && actual < result.distance) out.push('tooClose')
  if (input.approach === 'parallel') {
    const h = input.height ?? 0
    if (h < 0 || h > 1000) out.push('heightOutOfRange')
    if (result.maxResolution !== undefined && input.resolution > result.maxResolution) out.push('resolutionTooCoarse')
  }
  return out
}

/** 給定安裝距離時，機台停止時間（量測值，乘係數前）最多能多長；連 0 都放不下時為 null */
export function sdMaxStopMs(input: SdInput, actual: number): number | null {
  let lo = 0
  let hi = 10_000
  const fits = (ms: number) => safetyDistance({ ...input, stopMs: ms }).distance <= actual
  if (!fits(0)) return null
  if (fits(hi)) return hi
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (fits(mid)) lo = mid
    else hi = mid
  }
  return Math.floor(lo + 1e-6)
}

export interface SdRecord {
  id: string
  at: number
  machine: string
  input: SdInput
  result: SdResult
  /** 實際安裝距離 mm */
  actual: number
  issues: SdIssue[]
  pass: boolean
  by?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個確認編號：SD-年月日-流水號 */
export function nextSdId(records: readonly SdRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `SD-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
