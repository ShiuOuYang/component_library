/**
 * countingScale — 點數秤（用重量算數量）的計算
 *
 * 取樣：放 n 個樣品，單重 = 樣品淨重 ÷ n；之後數量 = 淨重 ÷ 單重（四捨五入）。
 * - 樣品太輕（只有秤最小刻度的幾十倍）時單重誤差大，算大量時會差好幾個
 * - 單重修正（APW enhancement）：數量還不多、讀值很接近整數時，用「目前淨重 ÷ 目前數量」重算單重，樣品數變大、單重更準
 */

export interface PieceCount {
  /** 四捨五入後的數量 */
  count: number
  /** 淨重 ÷ 單重（未四捨五入） */
  raw: number
  /** 離最近整數多遠（0–0.5）；大時可能混料或單重不準 */
  offset: number
}

/** 數量；單重不正確時 null */
export function countPieces(net: number, unitWeight: number | null | undefined): PieceCount | null {
  if (!unitWeight || !(unitWeight > 0) || !Number.isFinite(net)) return null
  const raw = net / unitWeight
  const count = Math.max(0, Math.round(raw))
  return { count, raw, offset: Math.abs(raw - Math.round(raw)) }
}

/** 單重 = 樣品淨重 ÷ 樣品數；不正確時 null */
export function unitWeightFromSample(net: number, pieces: number): number | null {
  if (!(net > 0) || !(pieces > 0) || !Number.isFinite(net)) return null
  return net / pieces
}

export type SampleQuality = 'good' | 'fair' | 'poor'

/**
 * 取樣品質：樣品淨重是秤最小刻度（resolution）的幾倍。
 * ≥ 1000 倍 good、≥ 100 倍 fair、更少 poor（單重誤差可能超過 1%）
 */
export function sampleQuality(sampleNet: number, resolution: number): SampleQuality {
  if (!(resolution > 0)) return 'good'
  const ratio = sampleNet / resolution
  return ratio >= 1000 ? 'good' : ratio >= 100 ? 'fair' : 'poor'
}

/**
 * 單重修正：目前數量比樣品數多、但不超過 maxFactor 倍，而且讀值離整數不到 maxOffset 時，
 * 用目前淨重重算單重。回傳新的 { unitWeight, basis }（basis 為計算單重用了幾個），不需要修正時 null。
 */
export function enhanceUnitWeight(
  net: number,
  unitWeight: number,
  basis: number,
  options: { maxFactor?: number; maxOffset?: number } = {},
): { unitWeight: number; basis: number } | null {
  const c = countPieces(net, unitWeight)
  if (!c || c.count <= basis) return null
  if (c.count > basis * (options.maxFactor ?? 2)) return null
  if (c.offset > (options.maxOffset ?? 0.2)) return null
  return { unitWeight: net / c.count, basis: c.count }
}
