/**
 * 規格判定：量測值對照規格下限（LSL）、目標值、規格上限（USL）
 *
 * specStatus(10.02, { lsl: 9.9, usl: 10.1, target: 10 })          // 'ok'
 * specStatus(10.09, { lsl: 9.9, usl: 10.1 }, { warnBand: 0.1 })    // 'warn'：距上限不到公差的 10%
 * specStatus(10.12, { lsl: 9.9, usl: 10.1 })                       // 'high'
 *
 * 只有單邊規格（例如拉力 ≥ 50）也可以；有目標值時以「目標到界限」當公差算警戒區。
 */

export interface SpecLimits {
  /** 規格下限 */
  lsl?: number | null
  /** 規格上限 */
  usl?: number | null
  /** 目標值（中心值） */
  target?: number | null
}

/** ok 合格、warn 合格但接近界限、low 低於下限、high 超出上限、none 沒有值或沒有規格 */
export type SpecStatus = 'ok' | 'warn' | 'low' | 'high' | 'none'

export interface SpecStatusOptions {
  /** 界限內側多寬算「接近界限」，為公差的比例（預設 0.1；0 不判定警戒） */
  warnBand?: number
}

const num = (v: number | null | undefined): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** 整理規格：去掉不是數字的值，上下限寫反時對調 */
export function normalizeSpec(limits: SpecLimits): { lsl: number | null; usl: number | null; target: number | null } {
  let lsl = num(limits.lsl)
  let usl = num(limits.usl)
  if (lsl !== null && usl !== null && lsl > usl) [lsl, usl] = [usl, lsl]
  return { lsl, usl, target: num(limits.target) }
}

/** 公差寬度：雙邊為 USL − LSL；單邊有目標值時為目標到界限的距離；否則 0 */
export function specTolerance(limits: SpecLimits): number {
  const { lsl, usl, target } = normalizeSpec(limits)
  if (lsl !== null && usl !== null) return usl - lsl
  if (target !== null && lsl !== null) return Math.abs(target - lsl)
  if (target !== null && usl !== null) return Math.abs(usl - target)
  return 0
}

/** 量測值的判定 */
export function specStatus(value: number | null | undefined, limits: SpecLimits, options: SpecStatusOptions = {}): SpecStatus {
  const v = num(value)
  const spec = normalizeSpec(limits)
  if (v === null || (spec.lsl === null && spec.usl === null)) return 'none'
  if (spec.lsl !== null && v < spec.lsl) return 'low'
  if (spec.usl !== null && v > spec.usl) return 'high'
  const band = Math.max(0, Math.min(0.5, options.warnBand ?? 0.1)) * specTolerance(spec)
  if (band > 0) {
    if (spec.lsl !== null && v < spec.lsl + band) return 'warn'
    if (spec.usl !== null && v > spec.usl - band) return 'warn'
  }
  return 'ok'
}

/** 判定是否不合格 */
export function isSpecNg(status: SpecStatus): boolean {
  return status === 'low' || status === 'high'
}

/**
 * 量表的顯示範圍：規格兩側各留 `padding`（公差的比例，預設 0.25）。
 * 單邊規格沒有目標值時，以界限值的一半（至少 1）當寬度。
 */
export function specDomain(limits: SpecLimits, padding = 0.25): [number, number] {
  const spec = normalizeSpec(limits)
  const { lsl, usl, target } = spec
  let lo: number
  let hi: number
  if (lsl !== null && usl !== null) {
    lo = lsl
    hi = usl
  } else {
    const edge = (lsl ?? usl ?? target ?? 0) as number
    const width = specTolerance(spec) || Math.max(1, Math.abs(edge) * 0.5)
    if (lsl !== null) {
      lo = lsl
      hi = Math.max(lsl + width, target ?? -Infinity)
    } else if (usl !== null) {
      lo = Math.min(usl - width, target ?? Infinity)
      hi = usl
    } else {
      lo = edge - width / 2
      hi = edge + width / 2
    }
  }
  const span = hi - lo || Math.max(1, Math.abs(lo) * 0.1)
  if (hi === lo) {
    lo -= span / 2
    hi += span / 2
  }
  const pad = span * Math.max(0, padding)
  return [lo - pad, hi + pad]
}
