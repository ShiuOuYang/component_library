/**
 * asnReceive - 進料收貨（ChptAsnReceive 使用，也可在後端做同樣的檢查）
 *
 * 供應商出貨前送來出貨通知（ASN）：哪些料號、各多少。收貨時逐箱掃標籤點收，
 * 依容許的多收 / 短收比例判斷每一行是否收齊，最後列出差異（短收、多收、破損）。
 */

export interface AsnLine {
  part: string
  /** 通知數量 */
  qty: number
  /** 品名 */
  name?: string
  unit?: string
}

export interface Asn {
  asn: string
  supplier?: string
  /** 採購單號 */
  po?: string
  lines: AsnLine[]
}

export interface AsnReceipt {
  id: string
  part: string
  /** 這一箱的數量 */
  qty: number
  /** 其中破損數量 */
  damaged?: number
  lot?: string
  at: number
  by?: string
}

export interface AsnTolerance {
  /** 可多收幾 %（預設 0） */
  over?: number
  /** 可短收幾 %（預設 0） */
  under?: number
}

export type AsnLineState = 'pending' | 'short' | 'ok' | 'over'

export interface AsnLineStatus {
  line: AsnLine
  received: number
  damaged: number
  /** 收到 − 通知 */
  diff: number
  state: AsnLineState
  /** 還可以收多少（含多收容許） */
  room: number
}

export type AsnRejectKind = 'notOnAsn' | 'overLimit'

const norm = (s: string): string => s.trim().toUpperCase()
const round = (n: number): number => Math.round(n * 1e6) / 1e6

/** 依料號找 ASN 行（不分大小寫） */
export function findAsnLine(asn: Asn, part: string): AsnLine | null {
  const key = norm(part)
  return asn.lines.find((l) => norm(l.part) === key) ?? null
}

/** 每一行的收貨狀態 */
export function asnLineStatus(asn: Asn, receipts: readonly AsnReceipt[], tol: AsnTolerance = {}): AsnLineStatus[] {
  return asn.lines.map((line) => {
    const mine = receipts.filter((r) => norm(r.part) === norm(line.part))
    const received = round(mine.reduce((n, r) => n + r.qty, 0))
    const damaged = round(mine.reduce((n, r) => n + (r.damaged ?? 0), 0))
    const max = line.qty * (1 + (tol.over ?? 0) / 100)
    const min = line.qty * (1 - (tol.under ?? 0) / 100)
    let state: AsnLineState
    if (received === 0) state = 'pending'
    else if (received > line.qty + 1e-9) state = 'over'
    else if (received + 1e-9 >= min) state = 'ok'
    else state = 'short'
    return { line, received, damaged, diff: round(received - line.qty), state, room: Math.max(0, round(max - received)) }
  })
}

/** 收一箱前的檢查：不在 ASN 上、超過多收容許 */
export function checkAsnReceive(asn: Asn, receipts: readonly AsnReceipt[], part: string, qty: number, tol: AsnTolerance = {}): AsnRejectKind | null {
  const line = findAsnLine(asn, part)
  if (!line) return 'notOnAsn'
  const st = asnLineStatus(asn, receipts, tol).find((s) => s.line === line)!
  if (qty > st.room + 1e-9) return 'overLimit'
  return null
}

/** 全部行都在容許範圍內（沒有待收、短收） */
export function asnComplete(asn: Asn, receipts: readonly AsnReceipt[], tol: AsnTolerance = {}): boolean {
  return asn.lines.length > 0 && asnLineStatus(asn, receipts, tol).every((s) => s.state === 'ok' || s.state === 'over')
}

/** 差異清單：數量不符或有破損的行 */
export function asnDiscrepancies(asn: Asn, receipts: readonly AsnReceipt[], tol: AsnTolerance = {}): AsnLineStatus[] {
  return asnLineStatus(asn, receipts, tol).filter((s) => s.diff !== 0 || s.damaged > 0)
}

/** 預設的標籤解析：「料號|數量|批號」或「料號,數量,批號」，數量與批號可省略 */
export function parseAsnLabel(code: string): { part: string; qty?: number; lot?: string } | null {
  const parts = code.split(/[|,;]/).map((s) => s.trim())
  if (!parts[0]) return null
  const qty = parts[1] ? Number(parts[1]) : undefined
  return {
    part: parts[0],
    ...(qty !== undefined && Number.isFinite(qty) && qty > 0 ? { qty } : {}),
    ...(parts[2] ? { lot: parts[2] } : {}),
  }
}
