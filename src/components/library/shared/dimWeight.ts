/**
 * dimWeight - 材積重量測（ChptDimWeight 使用，也可在後端做同樣的計算）
 *
 * 出貨前量箱子的長寬高與實重：材積重 = 長 × 寬 × 高 ÷ 承運商除數，
 * 計費重取實重與材積重較大者再進位；超過承運商的單邊長、周長或重量上限要提醒。
 * 長度以公分、重量以公斤計。
 */

export interface DimCarrier {
  id: string
  name: string
  /** 材積除數（cm³/kg），例如快遞 5000、空運 6000 */
  divisor: number
  /** 計費重進位單位（kg），預設 0.5 */
  roundTo?: number
  /** 最長邊上限（cm） */
  maxLength?: number
  /** 長 + 2 × (寬 + 高) 上限（cm） */
  maxGirth?: number
  /** 單件重量上限（kg） */
  maxWeight?: number
}

export interface DimSize {
  length: number
  width: number
  height: number
}

export type DimFlag = 'overLength' | 'overGirth' | 'overWeight'

export interface DimPackage extends DimSize {
  /** 箱號／追蹤號 */
  id: string
  at: number
  carrier: string
  /** 實重 */
  weight: number
  /** 材積重 */
  volumetric: number
  /** 計費重 */
  chargeable: number
  flags?: DimFlag[]
  by?: string
}

export interface DimResult {
  volumetric: number
  chargeable: number
  /** 計費重以材積重為準 */
  byVolume: boolean
  girth: number
  flags: DimFlag[]
}

export interface DimSummary {
  count: number
  weight: number
  volumetric: number
  chargeable: number
  /** 超規件數 */
  oversize: number
}

export type DimRejectKind = 'noId' | 'duplicate' | 'noDims' | 'noWeight' | 'noCarrier'

const r2 = (n: number): number => Math.round(n * 100) / 100

/** 進位到 step 的倍數（避免浮點誤差多進一格） */
export function roundUpTo(n: number, step: number): number {
  if (step <= 0) return r2(n)
  return r2(Math.ceil(n / step - 1e-9) * step)
}

/** 由長到短排序三邊 */
export function sortDims(size: DimSize): [number, number, number] {
  const [a, b, c] = [size.length, size.width, size.height].sort((x, y) => y - x)
  return [a, b, c]
}

/** 周長：最長邊 + 2 × (另兩邊) */
export function dimGirth(size: DimSize): number {
  const [l, w, h] = sortDims(size)
  return r2(l + 2 * (w + h))
}

/** 材積重 */
export function volumetricWeight(size: DimSize, divisor: number): number {
  return r2((size.length * size.width * size.height) / divisor)
}

/** 算材積重、計費重與超規項目 */
export function dimWeight(carrier: DimCarrier, size: DimSize, weight: number): DimResult {
  const volumetric = volumetricWeight(size, carrier.divisor)
  const girth = dimGirth(size)
  const [longest] = sortDims(size)
  const flags: DimFlag[] = []
  if (carrier.maxLength !== undefined && longest > carrier.maxLength) flags.push('overLength')
  if (carrier.maxGirth !== undefined && girth > carrier.maxGirth) flags.push('overGirth')
  if (carrier.maxWeight !== undefined && weight > carrier.maxWeight) flags.push('overWeight')
  return {
    volumetric,
    chargeable: roundUpTo(Math.max(weight, volumetric), carrier.roundTo ?? 0.5),
    byVolume: volumetric > weight,
    girth,
    flags,
  }
}

const positive = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0

/** 記錄前的檢查 */
export function checkDimEntry(
  packages: readonly DimPackage[],
  id: string,
  size: Partial<Record<keyof DimSize, number | null>>,
  weight: number | null | undefined,
  carrier?: DimCarrier | null,
): DimRejectKind | null {
  const code = id.trim().toUpperCase()
  if (!code) return 'noId'
  if (packages.some((p) => p.id.toUpperCase() === code)) return 'duplicate'
  if (!carrier) return 'noCarrier'
  if (!positive(size.length) || !positive(size.width) || !positive(size.height)) return 'noDims'
  if (!positive(weight)) return 'noWeight'
  return null
}

/** 合計 */
export function dimSummary(packages: readonly DimPackage[]): DimSummary {
  return packages.reduce<DimSummary>(
    (s, p) => ({
      count: s.count + 1,
      weight: r2(s.weight + p.weight),
      volumetric: r2(s.volumetric + p.volumetric),
      chargeable: r2(s.chargeable + p.chargeable),
      oversize: s.oversize + (p.flags?.length ? 1 : 0),
    }),
    { count: 0, weight: 0, volumetric: 0, chargeable: 0, oversize: 0 },
  )
}
