/**
 * 貨櫃／貨車封條：出貨時登錄櫃號與封條號碼，到貨時比對櫃號、實際封條與封條是否完整。
 */

export type SealStatus = 'sealed' | 'verified' | 'exception'

export type SealIssueKind = 'trailer' | 'missing' | 'unexpected' | 'damaged'

export interface SealIssue {
  kind: SealIssueKind
  /** missing / unexpected：封條號碼 */
  seal?: string
  /** trailer：實際看到的櫃號 */
  found?: string
}

export interface SealRecord {
  /** 出貨單號 */
  id: string
  /** 櫃號或車號 */
  trailer: string
  /** 上封時的封條號碼 */
  seals: string[]
  sealedAt: number
  sealedBy?: string
  /** 目的地 */
  destination?: string
  status: SealStatus
  checkedAt?: number
  checkedBy?: string
  /** 到貨時實際看到的封條 */
  found?: string[]
  issues?: SealIssue[]
}

/** 正規化封條或櫃號：去空白、轉大寫 */
export function sealNormalize(s: string): string {
  return s.replace(/\s+/g, '').toUpperCase()
}

/** 比對應有與實際封條 */
export function sealCompare(expected: readonly string[], found: readonly string[]): { missing: string[]; unexpected: string[] } {
  const e = new Set(expected.map(sealNormalize))
  const f = new Set(found.map(sealNormalize))
  return { missing: [...e].filter((x) => !f.has(x)), unexpected: [...f].filter((x) => !e.has(x)) }
}

/** 到貨核對，回傳所有問題；沒有問題表示通過 */
export function sealVerify(record: Pick<SealRecord, 'trailer' | 'seals'>, check: { trailer: string; found: readonly string[]; intact: boolean }): SealIssue[] {
  const out: SealIssue[] = []
  const trailer = sealNormalize(check.trailer)
  if (trailer !== sealNormalize(record.trailer)) out.push({ kind: 'trailer', found: trailer })
  const { missing, unexpected } = sealCompare(record.seals, check.found)
  for (const s of missing) out.push({ kind: 'missing', seal: s })
  for (const s of unexpected) out.push({ kind: 'unexpected', seal: s })
  if (!check.intact) out.push({ kind: 'damaged' })
  return out
}

/** 封條是否已用在其他紀錄（封條為一次性） */
export function sealInUse(records: readonly SealRecord[], seal: string): SealRecord | undefined {
  const s = sealNormalize(seal)
  return records.find((r) => r.seals.some((x) => sealNormalize(x) === s))
}

export type SealRejectKind = 'noTrailer' | 'noSeal' | 'sealUsed' | 'sealDuplicate' | 'trailerBusy' | 'notFound' | 'notSealed'

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個出貨單號：SH-年月日-流水號 */
export function nextSealRecordId(records: readonly SealRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `SH-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
