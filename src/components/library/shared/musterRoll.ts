/**
 * 緊急疏散點名：疏散開始時鎖定在場名單，到集合點逐一確認；
 * 未到的人列出最後所在區域供搜救，全部到齊或宣告結束時停止計時。
 */

export type MusterStatus = 'missing' | 'safe' | 'away'

export interface MusterPerson {
  id: string
  name: string
  /** 所屬區域或最後刷卡位置 */
  area?: string
}

export interface MusterMark {
  status: Exclude<MusterStatus, 'missing'>
  at: number
  /** 回報集合點 */
  point?: string
  by?: string
}

export interface MusterDrill {
  id: string
  startedAt: number
  endedAt?: number
  /** 疏散開始時鎖定的在場名單 */
  roster: MusterPerson[]
  marks: Record<string, MusterMark>
  /** 是否為演練 */
  drill?: boolean
  reason?: string
}

export interface MusterSummary {
  total: number
  safe: number
  away: number
  missing: number
  /** 已確認（safe + away）比例 0–1 */
  ratio: number
  done: boolean
  /** 全員確認所花毫秒；未完成為 null */
  clearMs: number | null
}

export function musterStatus(drill: MusterDrill, id: string): MusterStatus {
  return drill.marks[id]?.status ?? 'missing'
}

export function musterSummary(drill: MusterDrill): MusterSummary {
  let safe = 0
  let away = 0
  let last = 0
  for (const p of drill.roster) {
    const m = drill.marks[p.id]
    if (!m) continue
    if (m.status === 'safe') safe++
    else away++
    last = Math.max(last, m.at)
  }
  const total = drill.roster.length
  const missing = total - safe - away
  const done = total > 0 && missing === 0
  return { total, safe, away, missing, ratio: total ? (safe + away) / total : 0, done, clearMs: done ? last - drill.startedAt : null }
}

/** 依名稱、工號或區域找人（不分大小寫） */
export function findMusterPerson(roster: readonly MusterPerson[], query: string): MusterPerson[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const exact = roster.filter((p) => p.id.toLowerCase() === q)
  if (exact.length) return exact
  return roster.filter((p) => p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q))
}

/** 未到人員依區域分組 */
export function missingByArea(drill: MusterDrill, noArea = ''): { area: string; people: MusterPerson[] }[] {
  const groups = new Map<string, MusterPerson[]>()
  for (const p of drill.roster) {
    if (drill.marks[p.id]) continue
    const a = p.area ?? noArea
    const g = groups.get(a)
    if (g) g.push(p)
    else groups.set(a, [p])
  }
  return [...groups.entries()].map(([area, people]) => ({ area, people })).sort((a, b) => b.people.length - a.people.length || a.area.localeCompare(b.area))
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 經過時間 mm:ss（超過一小時為 h:mm:ss） */
export function musterElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

export function nextMusterId(drills: readonly MusterDrill[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `EV-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const x of drills) if (x.id.startsWith(prefix)) n = Math.max(n, Number(x.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(2, '0')
}

export type MusterRejectKind = 'noRoster' | 'notStarted' | 'notFound' | 'ambiguous' | 'already'
