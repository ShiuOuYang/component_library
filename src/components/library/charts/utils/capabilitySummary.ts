/**
 * 多特性製程能力總覽：一次計算幾十個量測特性的 Cpk / Ppk，依能力分級與排序。
 *
 * - 指標本身沿用 computeCapability（Cp / Cpk 用組內標準差，Pp / Ppk 用整體標準差）
 * - 信賴區間用 Bissell 近似：Ĉpk ± z·√(1 / (9n) + Ĉpk² / (2(n − 1)))
 * - 分級（預設門檻 1.0 / 1.33 / 1.67）：incapable < 1.0 ≤ marginal < 1.33 ≤ acceptable < 1.67 ≤ capable
 */
import { computeCapability, type CapabilityResult } from './spc'
import { normInv } from './probability'

export interface CapabilityChar {
  id: string
  label: string
  values: number[]
  lsl?: number | null
  usl?: number | null
  /** 組內標準差的子組大小（預設 1：移動全距） */
  subgroupSize?: number
  /** 分組（例如工站、零件） */
  group?: string
  unit?: string
}

export type CapabilityIndexKind = 'cpk' | 'ppk'
export type CapabilityLevel = 'capable' | 'acceptable' | 'marginal' | 'incapable' | 'na'

export interface CapabilityRow {
  char: CapabilityChar
  result: CapabilityResult
  /** 選用的指標值（Cpk 或 Ppk）；無法計算時為 null */
  value: number | null
  lo: number | null
  hi: number | null
  level: CapabilityLevel
}

/** 指標的信賴區間（Bissell）；n < 2 或指標為 null 時回傳 null */
export function capabilityInterval(index: number | null, n: number, confidence = 0.95): { lo: number; hi: number } | null {
  if (index === null || !Number.isFinite(index) || n < 2) return null
  const z = normInv(1 - (1 - confidence) / 2)
  const se = Math.sqrt(1 / (9 * n) + (index * index) / (2 * (n - 1)))
  return { lo: index - z * se, hi: index + z * se }
}

export function capabilityLevel(value: number | null, thresholds: [number, number, number] = [1, 1.33, 1.67]): CapabilityLevel {
  if (value === null || !Number.isFinite(value)) return 'na'
  if (value >= thresholds[2]) return 'capable'
  if (value >= thresholds[1]) return 'acceptable'
  if (value >= thresholds[0]) return 'marginal'
  return 'incapable'
}

export function summarizeCapability(
  chars: CapabilityChar[],
  opts: { index?: CapabilityIndexKind; confidence?: number; thresholds?: [number, number, number] } = {},
): CapabilityRow[] {
  const kind = opts.index ?? 'cpk'
  return chars.map((char) => {
    const values = char.values.filter((v) => Number.isFinite(v))
    const result = computeCapability({ values, lsl: char.lsl ?? null, usl: char.usl ?? null, subgroupSize: char.subgroupSize ?? 1 })
    const raw = kind === 'cpk' ? result.cpk : result.ppk
    // 資料太少（< 2）或沒有變異時標準差是 0 / NaN，指標會是無限大或 NaN：視為無法計算
    const value = raw !== null && Number.isFinite(raw) && result.n >= 2 ? raw : null
    const ci = capabilityInterval(value, result.n, opts.confidence)
    return { char, result, value, lo: ci?.lo ?? null, hi: ci?.hi ?? null, level: capabilityLevel(value, opts.thresholds) }
  })
}

/** 各等級的特性數 */
export function capabilityCounts(rows: CapabilityRow[]): Record<CapabilityLevel, number> {
  const out: Record<CapabilityLevel, number> = { capable: 0, acceptable: 0, marginal: 0, incapable: 0, na: 0 }
  for (const r of rows) out[r.level]++
  return out
}

export interface CapabilityGap {
  /**
   * 怎麼改善最直接：
   * met 已達標、center 只要把平均移到規格中心、both 置中之後還要縮小變異、
   * sigma 縮小變異（單邊規格，或平均已經在中心）、outside 單邊規格而且平均在規格外（縮小變異沒有用）
   */
  action: 'met' | 'center' | 'both' | 'sigma' | 'outside'
  target: number
  /** 指標用的標準差（Cpk 組內、Ppk 整體） */
  sigma: number
  /** 平均要移動多少才到規格中心；單邊規格為 null */
  shift: number | null
  /** 置中後的指標值；單邊規格為 null */
  centered: number | null
  /** 達標需要的標準差（both 時是置中之後的）；不需要縮小或縮小也沒用時為 null */
  sigmaNeeded: number | null
}

/** 離目標還差多少：先看置中夠不夠，不夠再算標準差要降到多少；指標無法計算時回傳 null */
export function capabilityGap(row: CapabilityRow, target: number, kind: CapabilityIndexKind = 'cpk'): CapabilityGap | null {
  if (row.value === null || !(target > 0)) return null
  const num = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const lsl = num(row.char.lsl)
  const usl = num(row.char.usl)
  const { mean } = row.result
  const sigma = kind === 'cpk' ? row.result.sigmaWithin : row.result.sigmaOverall
  const two = lsl !== null && usl !== null
  const shift = two ? (lsl + usl) / 2 - mean : null
  const centered = two ? (usl - lsl) / (6 * sigma) : null
  const base = { target, sigma, shift, centered }
  if (row.value >= target) return { ...base, action: 'met', sigmaNeeded: null }
  if (centered !== null && centered >= target) return { ...base, action: 'center', sigmaNeeded: null }
  // 平均幾乎就在中心（偏移不到公差的 1%）時不用再提置中
  if (two && Math.abs(shift ?? 0) >= (usl - lsl) * 0.01) return { ...base, action: 'both', sigmaNeeded: (usl - lsl) / (6 * target) }
  const room = Math.min(usl === null ? Infinity : usl - mean, lsl === null ? Infinity : mean - lsl)
  if (room <= 0) return { ...base, action: 'outside', sigmaNeeded: null }
  return { ...base, action: 'sigma', sigmaNeeded: room / (3 * target) }
}
