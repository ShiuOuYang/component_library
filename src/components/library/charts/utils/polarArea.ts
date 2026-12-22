/**
 * 玫瑰圖（極座標面積圖、南丁格爾玫瑰圖）的資料整理與幾何。
 *
 * 每個扇形的角度一樣大，數值決定扇形「伸出去多遠」。適合有循環的類別：一天 24 小時、一週 7 天、一年 12 個月 ——
 * 「哪個時段特別多」一眼看出來，而且頭尾相接（23 時旁邊就是 0 時），不像長條圖被切成兩端。
 *
 * 半徑預設用平方根刻度（面積與數值成正比）：用線性時數值加倍、面積變四倍，大的扇形會被誇大。
 * 有 group 時同一扇形依組別往外堆疊（例如不良類型），一樣以累計值換算半徑。
 */

export interface PolarAreaDatum {
  /** 扇形（例如時段） */
  label: string
  value: number | null | undefined
  /** 堆疊的組別（例如不良類型）；不給時整個扇形一個顏色 */
  group?: string
}

export interface PolarAreaPart {
  group: string
  value: number
  /** 堆疊起點與終點（累計值） */
  start: number
  end: number
}

export interface PolarAreaSector {
  label: string
  index: number
  /** 只含顯示中的組 */
  total: number
  parts: PolarAreaPart[]
}

export interface PolarAreaResult {
  sectors: PolarAreaSector[]
  /** 出現過的組別（依 groupOrder，再依第一次出現） */
  groups: string[]
  /** 最大的扇形合計 */
  max: number
}

export type PolarAreaScale = 'sqrt' | 'linear'

const clean = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

/**
 * 依扇形與組別加總（同一扇形、同一組別的多筆會相加）
 * @param order 扇形順序（例如 0～23 時）；資料裡沒有的扇形也會畫（值為 0）
 * @param hidden 隱藏的組（不算進合計與最大值）
 */
export function polarAreaSectors(
  data: readonly PolarAreaDatum[],
  o: { order?: readonly string[]; groupOrder?: readonly string[]; hidden?: readonly string[]; fallbackGroup?: string } = {},
): PolarAreaResult {
  const fallback = o.fallbackGroup ?? ''
  const labels: string[] = [...(o.order ?? [])]
  const groups: string[] = [...(o.groupOrder ?? [])]
  const sums = new Map<string, Map<string, number>>()
  for (const d of data) {
    const g = d.group ?? fallback
    if (!labels.includes(d.label)) labels.push(d.label)
    if (!groups.includes(g)) groups.push(g)
    const m = sums.get(d.label) ?? new Map<string, number>()
    m.set(g, (m.get(g) ?? 0) + clean(d.value))
    sums.set(d.label, m)
  }
  const hidden = new Set(o.hidden ?? [])
  let max = 0
  const sectors = labels.map((label, index) => {
    const m = sums.get(label)
    let acc = 0
    const parts: PolarAreaPart[] = []
    for (const g of groups) {
      if (hidden.has(g)) continue
      const v = m?.get(g) ?? 0
      if (!v) continue
      parts.push({ group: g, value: v, start: acc, end: acc + v })
      acc += v
    }
    max = Math.max(max, acc)
    return { label, index, total: acc, parts }
  })
  return { sectors, groups, max }
}

/** 累計值 → 半徑 */
export function polarRadius(value: number, max: number, inner: number, outer: number, scale: PolarAreaScale = 'sqrt'): number {
  if (!(max > 0) || !(value > 0)) return inner
  const r = Math.min(1, value / max)
  const f = scale === 'sqrt' ? Math.sqrt(r) : r
  if (scale === 'sqrt' && inner > 0) {
    // 有內圈時讓「環」的面積與數值成正比
    return Math.sqrt(inner * inner + r * (outer * outer - inner * inner))
  }
  return inner + f * (outer - inner)
}

/** 第 i 個扇形（共 n 個）的起訖角度（弧度，0 = 正上方、順時針） */
export function polarAngles(i: number, n: number, startAngle = 0): { a0: number; a1: number; mid: number } {
  const step = (2 * Math.PI) / Math.max(1, n)
  const a0 = startAngle + i * step
  return { a0, a1: a0 + step, mid: a0 + step / 2 }
}

/** 扇形外面的標籤每幾個畫一個：圓周上每個標籤至少要 minSpacing 像素 */
export function polarLabelStep(n: number, radius: number, minSpacing = 36): number {
  if (n <= 0) return 1
  const per = (2 * Math.PI * radius) / n
  return Math.max(1, Math.ceil(minSpacing / Math.max(1, per)))
}

/** 刻度（平方根刻度時取「好讀」的值，避免內圈擠在一起） */
export function polarTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return []
  const raw = max / count
  const p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= raw) ?? 10 * p
  const out: number[] = []
  for (let v = step; v <= max * 1.0001; v += step) out.push(Number(v.toPrecision(12)))
  return out
}

/** 連續區段（含兩端的索引），順時針從 start 到 end；end 小於 start 時跨過頭尾 */
export type PolarAreaRange = [number, number]

/** 區間內的索引（順時針）；超出範圍或不是整數時回傳空陣列 */
export function polarRangeIndices(range: readonly [number, number] | null | undefined, n: number): number[] {
  if (!range) return []
  const [a, b] = range
  const ok = (i: number) => Number.isInteger(i) && i >= 0 && i < n
  if (!ok(a) || !ok(b)) return []
  const count = ((b - a + n) % n) + 1
  return Array.from({ length: count }, (_, k) => (a + k) % n)
}

export interface PolarAreaRangeSummary {
  /** 起點與終點的區段名稱 */
  from: string
  to: string
  indices: number[]
  count: number
  total: number
  /** 佔全部的比例（0～1） */
  share: number
  mean: number
  /** 全部區段的平均 */
  overallMean: number
  /** 比整體平均高（正）或低（負）的比例；整體平均為 0 時 null */
  vsAverage: number | null
}

/** 選取區間的合計、佔比與平均（跟全部區段的平均比較） */
export function summarizePolarRange(sectors: readonly PolarAreaSector[], range: readonly [number, number] | null | undefined): PolarAreaRangeSummary | null {
  const indices = polarRangeIndices(range, sectors.length)
  if (!indices.length) return null
  const all = sectors.reduce((a, s) => a + s.total, 0)
  const total = indices.reduce((a, i) => a + sectors[i].total, 0)
  const mean = total / indices.length
  const overallMean = all / sectors.length
  return {
    from: sectors[indices[0]].label,
    to: sectors[indices[indices.length - 1]].label,
    indices,
    count: indices.length,
    total,
    share: all > 0 ? total / all : 0,
    mean,
    overallMean,
    vsAverage: overallMean > 0 ? mean / overallMean - 1 : null,
  }
}
