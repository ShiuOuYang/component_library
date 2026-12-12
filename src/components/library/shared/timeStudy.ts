/**
 * timeStudy - 工時量測（ChptTimeStudy 使用，也可在報表或後端用同樣的算法）
 *
 * 把一個作業拆成幾個要素，連續量測多個循環；每個要素取平均（剔除異常值），
 * 乘上評比（作業員速度相對於標準的百分比）得到正常時間，再加上寬放得到標準工時。
 */

export interface StudyElement {
  id: string
  name: string
  /** 評比（%），100 為標準速度 */
  rating?: number
}

export interface StudyReading {
  /** 第幾個循環（1 起算） */
  cycle: number
  /** 要素 id */
  element: string
  /** 時間（毫秒） */
  ms: number
  /** 剔除（異常值，不列入平均） */
  excluded?: boolean
}

export interface ElementStats {
  n: number
  mean: number
  min: number
  max: number
  /** 樣本標準差 */
  sd: number
}

export interface StudyResult {
  elements: { id: string; name: string; stats: ElementStats; rating: number; normal: number }[]
  /** 正常時間（毫秒） */
  normal: number
  /** 標準工時（毫秒） = 正常時間 × (1 + 寬放%) */
  standard: number
  /** 完成的循環數（每個要素都有量測的） */
  cycles: number
}

const EMPTY: ElementStats = { n: 0, mean: 0, min: 0, max: 0, sd: 0 }

/** 一組數值的統計 */
export function stats(values: readonly number[]): ElementStats {
  const n = values.length
  if (!n) return { ...EMPTY }
  const mean = values.reduce((a, b) => a + b, 0) / n
  const sd = n > 1 ? Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1)) : 0
  return { n, mean, min: Math.min(...values), max: Math.max(...values), sd }
}

/** 某要素的統計（不含剔除的） */
export function elementStats(readings: readonly StudyReading[], element: string): ElementStats {
  return stats(readings.filter((r) => r.element === element && !r.excluded).map((r) => r.ms))
}

/**
 * 建議剔除：跟「其餘各筆」比（不含自己，異常值才不會撐大標準差），
 * 離其餘平均超過 k 個標準差、而且差距超過其餘平均的 minRatio（預設 10%）。至少 4 筆才判斷。
 */
export function suggestOutliers(readings: readonly StudyReading[], element: string, k = 2, minRatio = 0.1): StudyReading[] {
  const list = readings.filter((r) => r.element === element)
  if (list.length < 4) return []
  return list.filter((r) => {
    const others = stats(list.filter((x) => x !== r).map((x) => x.ms))
    const diff = Math.abs(r.ms - others.mean)
    return diff > k * others.sd && diff > minRatio * others.mean
  })
}

/**
 * 需要的循環數：要讓平均值的誤差在 ±accuracy（例如 0.05 = ±5%）內、信賴水準對應 z（1.96 ≈ 95%）
 * n = (z × sd / (accuracy × mean))²，無條件進位；資料不足回傳 null
 */
export function cyclesNeeded(values: readonly number[], accuracy = 0.05, z = 1.96): number | null {
  const s = stats(values)
  if (s.n < 2 || s.mean <= 0) return null
  return Math.max(1, Math.ceil(((z * s.sd) / (accuracy * s.mean)) ** 2))
}

/** 完成的循環數：每個要素都有量測（含剔除）的循環 */
export function completedCycles(elements: readonly StudyElement[], readings: readonly StudyReading[]): number {
  if (!elements.length) return 0
  const byCycle = new Map<number, Set<string>>()
  for (const r of readings) {
    const set = byCycle.get(r.cycle) ?? new Set<string>()
    set.add(r.element)
    byCycle.set(r.cycle, set)
  }
  let n = 0
  for (const set of byCycle.values()) if (elements.every((e) => set.has(e.id))) n += 1
  return n
}

/** 標準工時 */
export function standardTime(elements: readonly StudyElement[], readings: readonly StudyReading[], allowancePct = 0): StudyResult {
  const rows = elements.map((e) => {
    const s = elementStats(readings, e.id)
    const rating = e.rating ?? 100
    return { id: e.id, name: e.name, stats: s, rating, normal: (s.mean * rating) / 100 }
  })
  const normal = rows.reduce((a, r) => a + r.normal, 0)
  return { elements: rows, normal, standard: normal * (1 + allowancePct / 100), cycles: completedCycles(elements, readings) }
}
