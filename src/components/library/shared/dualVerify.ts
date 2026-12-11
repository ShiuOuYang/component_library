/**
 * 雙人覆核（ChptDualVerify）：作業員做完、簽名之後，由另一個人獨立覆核再簽名（四眼原則）。
 *
 * 覆核人要「自己」再讀一次數值（盲核：看不到作業員填的值），兩邊一致才算通過；
 * 數字欄位可以給容差，文字欄位比對時忽略空白與大小寫。
 * 所有函式都是純函式。
 */
import type { Operator } from './useOperator'

export interface DualVerifyField {
  id: string
  /** 欄位名稱，例如「投料批號」「烘烤溫度」 */
  label: string
  /** number 數字（預設）、text 文字（批號、條碼） */
  type?: 'number' | 'text'
  /** 單位 */
  unit?: string
  /** 數字容差（絕對值）；兩人的值相差不超過它算一致 */
  tolerance?: number
}

export interface DualVerifyItem {
  id: string
  label: string
}

export type DualVerifyValues = Record<string, string>

export type DualVerifySignError = 'denied' | 'self' | 'role' | 'failed'

/** 正規化文字：去掉所有空白、轉大寫 */
export function normalizeEntry(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase()
}

/** 單一欄位是否一致 */
export function sameEntry(field: DualVerifyField, a: string | undefined, b: string | undefined): boolean {
  const x = (a ?? '').trim()
  const y = (b ?? '').trim()
  if (!x || !y) return false
  if ((field.type ?? 'number') === 'text') return normalizeEntry(x) === normalizeEntry(y)
  const nx = Number(x)
  const ny = Number(y)
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) return false
  return Math.abs(nx - ny) <= Math.abs(field.tolerance ?? 0) + 1e-9
}

/** 兩人填的值哪些欄位不一致（回傳欄位 id） */
export function compareEntries(fields: readonly DualVerifyField[], performer: DualVerifyValues, checker: DualVerifyValues): string[] {
  return fields.filter((f) => !sameEntry(f, performer[f.id], checker[f.id])).map((f) => f.id)
}

/** 欄位是否都填了，而且數字欄位是數字 */
export function missingEntries(fields: readonly DualVerifyField[], values: DualVerifyValues): string[] {
  return fields
    .filter((f) => {
      const v = (values[f.id] ?? '').trim()
      if (!v) return true
      return (f.type ?? 'number') === 'number' && !Number.isFinite(Number(v))
    })
    .map((f) => f.id)
}

/** 覆核人是否可以覆核：不能是作業員本人；給了 roles 時職稱要在清單內 */
export function checkerAllowed(performer: Operator | null, checker: Operator, roles?: readonly string[]): 'ok' | 'self' | 'role' {
  if (performer && performer.id === checker.id) return 'self'
  if (roles && roles.length && !roles.includes(checker.role ?? '')) return 'role'
  return 'ok'
}
