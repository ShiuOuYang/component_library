/**
 * 供應商評鑑：品質、交期、成本、服務四項依權重算總分，再依門檻分級。
 *
 * - 品質：PPM 從 ppmBest（100 分）到 ppmWorst（0 分）線性換算；沒有 PPM 時用批退率（0 → 100 分、rejectWorst → 0 分）
 * - 交期：準交率從 deliveryFloor（0 分）到 100%（100 分）線性換算
 * - 成本、服務：直接給 0–100 分
 * - 總分：可用項目的加權平均（某一項沒有資料時，其餘項目的權重重新分配，不會因為缺資料而被扣成 0 分）
 * - 分級：≥ A 門檻為 A，依序 B、C，其餘 D；最近兩期都在 C 級以下（含）列為「需要改善」
 */

export interface SupplierPeriod {
  period: string
  /** 不良率 PPM */
  ppm?: number
  /** 批退率（0–1） */
  lotReject?: number
  /** 準交率（0–1） */
  onTime?: number
  /** 成本分數（0–100） */
  cost?: number
  /** 服務分數（0–100） */
  service?: number
}

export interface SupplierRecord {
  id: string
  name: string
  category?: string
  /** 依時間順序 */
  periods: SupplierPeriod[]
}

export type ScoreKey = 'quality' | 'delivery' | 'cost' | 'service'
export type SupplierGrade = 'A' | 'B' | 'C' | 'D'

export interface ScoreConfig {
  weights: Record<ScoreKey, number>
  ppmBest: number
  ppmWorst: number
  rejectWorst: number
  deliveryFloor: number
  /** 分級門檻（A、B、C 的最低分） */
  thresholds: { A: number; B: number; C: number }
}

export const DEFAULT_SCORE_CONFIG: ScoreConfig = {
  weights: { quality: 40, delivery: 30, cost: 20, service: 10 },
  ppmBest: 0,
  ppmWorst: 5000,
  rejectWorst: 0.05,
  deliveryFloor: 0.8,
  thresholds: { A: 90, B: 80, C: 70 },
}

export const SCORE_KEYS: ScoreKey[] = ['quality', 'delivery', 'cost', 'service']

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const clamp100 = (v: number) => Math.min(100, Math.max(0, v))

export interface PeriodScore {
  period: string
  /** 各項分數；沒有資料時為 null */
  scores: Record<ScoreKey, number | null>
  /** 總分；四項都沒有資料時為 null */
  total: number | null
}

export function periodScore(p: SupplierPeriod, config: ScoreConfig = DEFAULT_SCORE_CONFIG): PeriodScore {
  let quality: number | null = null
  if (num(p.ppm)) {
    const span = config.ppmWorst - config.ppmBest
    quality = span > 0 ? clamp100(((config.ppmWorst - p.ppm) / span) * 100) : p.ppm <= config.ppmBest ? 100 : 0
  } else if (num(p.lotReject)) {
    quality = config.rejectWorst > 0 ? clamp100((1 - p.lotReject / config.rejectWorst) * 100) : p.lotReject <= 0 ? 100 : 0
  }
  const delivery = num(p.onTime) ? clamp100(((p.onTime - config.deliveryFloor) / Math.max(1e-9, 1 - config.deliveryFloor)) * 100) : null
  const scores: Record<ScoreKey, number | null> = {
    quality,
    delivery,
    cost: num(p.cost) ? clamp100(p.cost) : null,
    service: num(p.service) ? clamp100(p.service) : null,
  }
  let wSum = 0
  let sum = 0
  for (const k of SCORE_KEYS) {
    const w = Math.max(0, config.weights[k] || 0)
    if (scores[k] === null || !w) continue
    wSum += w
    sum += w * (scores[k] as number)
  }
  return { period: p.period, scores, total: wSum > 0 ? sum / wSum : null }
}

export function gradeOf(total: number | null, thresholds: ScoreConfig['thresholds'] = DEFAULT_SCORE_CONFIG.thresholds): SupplierGrade | null {
  if (total === null) return null
  if (total >= thresholds.A) return 'A'
  if (total >= thresholds.B) return 'B'
  if (total >= thresholds.C) return 'C'
  return 'D'
}

export interface SupplierScore {
  id: string
  name: string
  category?: string
  /** 各期分數（依時間順序） */
  history: PeriodScore[]
  latest: PeriodScore | null
  grade: SupplierGrade | null
  /** 與上一期總分的差 */
  delta: number | null
  /** 最近兩期都在 C 級以下（含） */
  needsImprovement: boolean
  rank: number
}

const BAD: (SupplierGrade | null)[] = ['C', 'D']

/** 評分並排名（總分高的在前；沒有分數的排最後） */
export function rankSuppliers(records: SupplierRecord[], config: ScoreConfig = DEFAULT_SCORE_CONFIG): SupplierScore[] {
  const scored = records.map((r) => {
    const history = r.periods.map((p) => periodScore(p, config))
    const latest = history[history.length - 1] ?? null
    const prev = history[history.length - 2] ?? null
    const grade = gradeOf(latest?.total ?? null, config.thresholds)
    const prevGrade = gradeOf(prev?.total ?? null, config.thresholds)
    return {
      id: r.id,
      name: r.name,
      category: r.category,
      history,
      latest,
      grade,
      delta: latest?.total !== null && latest?.total !== undefined && prev?.total !== null && prev?.total !== undefined ? latest.total - prev.total : null,
      needsImprovement: BAD.includes(grade) && BAD.includes(prevGrade),
      rank: 0,
    }
  })
  scored.sort((a, b) => (b.latest?.total ?? -1) - (a.latest?.total ?? -1) || a.name.localeCompare(b.name))
  scored.forEach((s, i) => (s.rank = i + 1))
  return scored
}

export function gradeCounts(scores: SupplierScore[]): Record<SupplierGrade, number> {
  const out: Record<SupplierGrade, number> = { A: 0, B: 0, C: 0, D: 0 }
  for (const s of scores) if (s.grade) out[s.grade]++
  return out
}
