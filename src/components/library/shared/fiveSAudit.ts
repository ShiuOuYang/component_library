/**
 * 5S 稽核：逐項打分、各類小計、總分與等級、和同區域上次稽核比較。
 */

export type FiveSCategory = 'sort' | 'setInOrder' | 'shine' | 'standardize' | 'sustain'

export const FIVE_S_CATEGORIES: readonly FiveSCategory[] = ['sort', 'setInOrder', 'shine', 'standardize', 'sustain']

export interface FiveSItem {
  id: string
  category: FiveSCategory
  label: string
  /** 評分標準說明 */
  hint?: string
}

export interface FiveSGrade {
  /** 達到這個百分比（0–100）就是這個等級 */
  min: number
  grade: string
}

export const DEFAULT_FIVE_S_GRADES: readonly FiveSGrade[] = [
  { min: 90, grade: 'A' },
  { min: 80, grade: 'B' },
  { min: 70, grade: 'C' },
  { min: 0, grade: 'D' },
]

export interface FiveSScoreSum {
  score: number
  max: number
  /** 0–100，取一位小數 */
  pct: number
}

export interface FiveSAuditRecord {
  id: string
  area: string
  at: number
  auditor?: string
  scores: Record<string, number>
  /** 缺失說明（item id → 說明） */
  notes: Record<string, string>
  score: number
  max: number
  pct: number
  grade: string
}

export type FiveSRejectKind = 'noArea' | 'incomplete' | 'noteRequired'

const round1 = (n: number) => Math.round(n * 10) / 10
const sum = (score: number, max: number): FiveSScoreSum => ({ score, max, pct: max ? round1((score / max) * 100) : 0 })

/** 各類小計（沒有項目的類別不列出） */
export function fiveSCategoryScores(items: readonly FiveSItem[], scores: Readonly<Record<string, number | undefined>>, maxScore = 4): Partial<Record<FiveSCategory, FiveSScoreSum>> {
  const out: Partial<Record<FiveSCategory, FiveSScoreSum>> = {}
  for (const c of FIVE_S_CATEGORIES) {
    const list = items.filter((i) => i.category === c)
    if (!list.length) continue
    out[c] = sum(
      list.reduce((a, i) => a + (scores[i.id] ?? 0), 0),
      list.length * maxScore,
    )
  }
  return out
}

/** 總分（沒打分的項目算 0） */
export function fiveSTotal(items: readonly FiveSItem[], scores: Readonly<Record<string, number | undefined>>, maxScore = 4): FiveSScoreSum {
  return sum(
    items.reduce((a, i) => a + (scores[i.id] ?? 0), 0),
    items.length * maxScore,
  )
}

/** 依百分比取等級 */
export function fiveSGrade(pct: number, grades: readonly FiveSGrade[] = DEFAULT_FIVE_S_GRADES): string {
  const sorted = [...grades].sort((a, b) => b.min - a.min)
  return (sorted.find((g) => pct >= g.min) ?? sorted[sorted.length - 1])?.grade ?? ''
}

/** 需要寫缺失說明的項目（分數 ≤ noteBelow 且沒寫） */
export function fiveSMissingNotes(items: readonly FiveSItem[], scores: Readonly<Record<string, number | undefined>>, notes: Readonly<Record<string, string | undefined>>, noteBelow = 1): string[] {
  return items.filter((i) => typeof scores[i.id] === 'number' && (scores[i.id] as number) <= noteBelow && !notes[i.id]?.trim()).map((i) => i.id)
}

/** 送出前檢查 */
export function checkFiveSAudit(
  area: string,
  items: readonly FiveSItem[],
  scores: Readonly<Record<string, number | undefined>>,
  notes: Readonly<Record<string, string | undefined>>,
  noteBelow = 1,
): FiveSRejectKind | null {
  if (!area.trim()) return 'noArea'
  if (items.some((i) => typeof scores[i.id] !== 'number')) return 'incomplete'
  if (fiveSMissingNotes(items, scores, notes, noteBelow).length) return 'noteRequired'
  return null
}

/** 同區域最近一次稽核（before 之前） */
export function lastFiveSAudit(audits: readonly FiveSAuditRecord[], area: string, before = Infinity): FiveSAuditRecord | null {
  let best: FiveSAuditRecord | null = null
  for (const a of audits) if (a.area === area && a.at < before && (!best || a.at > best.at)) best = a
  return best
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個稽核單號：5S-年月日-流水號 */
export function nextFiveSId(audits: readonly FiveSAuditRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `5S-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const a of audits) if (a.id.startsWith(prefix)) n = Math.max(n, Number(a.id.slice(prefix.length)) || 0)
  return prefix + pad(n + 1)
}
