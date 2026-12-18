/**
 * 安全行為觀察（BBS）：依類別記錄觀察到的安全與不安全行為次數，算出安全行為比例，找出最需要加強的類別。
 */

export interface SoCategory {
  id: string
  label: string
}

export interface SoCount {
  safe: number
  atRisk: number
}

export interface SoRecord {
  id: string
  at: number
  area: string
  task: string
  counts: Record<string, SoCount>
  /** 有當場給回饋 */
  feedback: boolean
  note: string
  by?: string
}

export type SoRejectKind = 'noArea' | 'noObservation' | 'noNote'

/** 預設類別的 id（名稱來自語系 safetyObservation.defaultCategories） */
export const DEFAULT_SO_CATEGORIES = ['ppe', 'position', 'tools', 'procedure', 'housekeeping'] as const
export type DefaultSoCategoryId = (typeof DEFAULT_SO_CATEGORIES)[number]

const n = (x: number | undefined) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)

/** 合計與安全比例（0–1；沒有觀察時為 null） */
export function soTotals(counts: Record<string, Partial<SoCount>>): SoCount & { pct: number | null } {
  let safe = 0
  let atRisk = 0
  for (const c of Object.values(counts)) {
    safe += n(c.safe)
    atRisk += n(c.atRisk)
  }
  const total = safe + atRisk
  return { safe, atRisk, pct: total ? Math.round((safe / total) * 1000) / 1000 : null }
}

export function checkSoCard(area: string, counts: Record<string, Partial<SoCount>>, note: string): SoRejectKind | null {
  if (!area.trim()) return 'noArea'
  const t = soTotals(counts)
  if (t.safe + t.atRisk === 0) return 'noObservation'
  if (t.atRisk > 0 && !note.trim()) return 'noNote'
  return null
}

export interface SoSummary {
  cards: number
  safe: number
  atRisk: number
  pct: number | null
  /** 各類別合計與比例 */
  byCategory: Record<string, SoCount & { pct: number | null }>
  /** 不安全行為最多的類別；沒有不安全行為時為 null */
  worst: string | null
  /** 有給回饋的比例 */
  feedbackPct: number | null
}

/** 彙總 since 之後的觀察卡 */
export function soSummary(records: readonly SoRecord[], categories: readonly string[], since = 0): SoSummary {
  const list = records.filter((r) => r.at >= since)
  const byCategory: SoSummary['byCategory'] = {}
  for (const id of categories) {
    let safe = 0
    let atRisk = 0
    for (const r of list) {
      safe += n(r.counts[id]?.safe)
      atRisk += n(r.counts[id]?.atRisk)
    }
    byCategory[id] = { safe, atRisk, pct: safe + atRisk ? Math.round((safe / (safe + atRisk)) * 1000) / 1000 : null }
  }
  const all = soTotals(Object.fromEntries(categories.map((id) => [id, byCategory[id]])))
  let worst: string | null = null
  for (const id of categories) if (byCategory[id].atRisk > 0 && (!worst || byCategory[id].atRisk > byCategory[worst].atRisk)) worst = id
  return {
    cards: list.length,
    safe: all.safe,
    atRisk: all.atRisk,
    pct: all.pct,
    byCategory,
    worst,
    feedbackPct: list.length ? Math.round((list.filter((r) => r.feedback).length / list.length) * 1000) / 1000 : null,
  }
}

const pad = (x: number) => String(x).padStart(2, '0')

/** 下一個觀察卡編號：SO-年月日-流水號 */
export function nextSoId(records: readonly SoRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `SO-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let m = 0
  for (const r of records) if (r.id.startsWith(prefix)) m = Math.max(m, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(m + 1).padStart(3, '0')
}
