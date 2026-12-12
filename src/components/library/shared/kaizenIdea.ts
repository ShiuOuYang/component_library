/**
 * 改善提案：提案檢查、評分與獎勵等級、狀態流轉、合計。
 */

/** 效益類別：安全、品質、成本、交期、士氣 */
export type KaizenBenefit = 'safety' | 'quality' | 'cost' | 'delivery' | 'morale'

export const KAIZEN_BENEFITS: readonly KaizenBenefit[] = ['safety', 'quality', 'cost', 'delivery', 'morale']

export type KaizenStatus = 'submitted' | 'approved' | 'implemented' | 'closed' | 'declined'

export interface KaizenCriterion {
  id: string
  label: string
  max: number
}

export interface KaizenTier {
  /** 總分達到這個分數就是這個等級 */
  min: number
  grade: string
  /** 獎金 */
  reward: number
}

export const DEFAULT_KAIZEN_TIERS: readonly KaizenTier[] = [
  { min: 16, grade: 'A', reward: 3000 },
  { min: 12, grade: 'B', reward: 1500 },
  { min: 8, grade: 'C', reward: 500 },
  { min: 0, grade: 'D', reward: 100 },
]

export interface KaizenDraft {
  title: string
  /** 現況問題 */
  problem: string
  /** 改善做法 */
  idea: string
  benefits: KaizenBenefit[]
  /** 預估每年節省金額 */
  saving?: number | null
  area?: string
}

export interface KaizenEvent {
  status: KaizenStatus
  at: number
  by?: string
  note?: string
}

export interface KaizenIdea {
  id: string
  title: string
  problem: string
  idea: string
  benefits: KaizenBenefit[]
  saving?: number
  area?: string
  proposer?: string
  at: number
  status: KaizenStatus
  scores?: Record<string, number>
  score?: number
  grade?: string
  reward?: number
  /** 實施後的實際每年節省金額 */
  actualSaving?: number
  history: KaizenEvent[]
}

export type KaizenRejectKind = 'noTitle' | 'noProblem' | 'noIdea' | 'tooShort' | 'noBenefit' | 'badScore' | 'badMove'

/** 提案前檢查 */
export function checkKaizenDraft(draft: KaizenDraft, minLength = 10): KaizenRejectKind | null {
  if (!draft.title.trim()) return 'noTitle'
  if (!draft.problem.trim()) return 'noProblem'
  if (!draft.idea.trim()) return 'noIdea'
  if (draft.problem.trim().length + draft.idea.trim().length < minLength) return 'tooShort'
  if (!draft.benefits.length) return 'noBenefit'
  return null
}

/** 評分合計；有項目沒打分或超出範圍時回傳 null */
export function kaizenScore(criteria: readonly KaizenCriterion[], scores: Readonly<Record<string, number | null | undefined>>): { score: number; max: number } | null {
  let score = 0
  for (const c of criteria) {
    const v = scores[c.id]
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > c.max) return null
    score += v
  }
  return { score, max: criteria.reduce((a, c) => a + c.max, 0) }
}

/** 依總分取獎勵等級 */
export function kaizenTier(score: number, tiers: readonly KaizenTier[] = DEFAULT_KAIZEN_TIERS): KaizenTier | null {
  return [...tiers].sort((a, b) => b.min - a.min).find((t) => score >= t.min) ?? null
}

const MOVES: Record<KaizenStatus, readonly KaizenStatus[]> = {
  submitted: ['approved', 'declined'],
  approved: ['implemented', 'declined'],
  implemented: ['closed'],
  closed: [],
  declined: [],
}

/** 狀態能不能這樣流轉 */
export function canKaizenMove(from: KaizenStatus, to: KaizenStatus): boolean {
  return MOVES[from].includes(to)
}

export interface KaizenSummary {
  total: number
  byStatus: Record<KaizenStatus, number>
  /** 已實施與結案的實際節省（沒填實際值時用預估） */
  saving: number
  /** 核准提案的獎金合計 */
  reward: number
}

export function kaizenSummary(ideas: readonly KaizenIdea[]): KaizenSummary {
  const byStatus: Record<KaizenStatus, number> = { submitted: 0, approved: 0, implemented: 0, closed: 0, declined: 0 }
  let saving = 0
  let reward = 0
  for (const i of ideas) {
    byStatus[i.status] += 1
    if (i.status === 'implemented' || i.status === 'closed') saving += i.actualSaving ?? i.saving ?? 0
    if (i.status !== 'declined' && i.status !== 'submitted') reward += i.reward ?? 0
  }
  return { total: ideas.length, byStatus, saving, reward }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個提案編號：KZ-年月-流水號（每月重算） */
export function nextKaizenId(ideas: readonly KaizenIdea[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `KZ-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}-`
  let n = 0
  for (const i of ideas) if (i.id.startsWith(prefix)) n = Math.max(n, Number(i.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
