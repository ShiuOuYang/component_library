/**
 * 標籤比對（ChptLabelVerify）：掃描標籤上的條碼，逐欄和應有的值比對。
 *
 * 每個欄位可以從三種地方取值（依序嘗試）：
 * - `ai`：GS1 應用識別碼（例如 '10' 批號、'17' 效期、'30' 數量），條碼是 GS1 格式時用
 * - `prefix`：資料識別碼前綴（ANSI MH10.8.2，例如 'P' 料號、'1T' 批號、'Q' 數量），條碼以它開頭時取後面的值
 * - `match`：正規表示式；有第一個括號群組時取群組，否則取整串
 */
import { parseGs1 } from './gs1'

export type LabelExpected = string | number | RegExp | ((value: string) => boolean)

export interface LabelField {
  key: string
  /** 顯示名稱 */
  label: string
  /** 應有的值：字串（不分大小寫、去頭尾空白）、數字（數值相等）、正規表示式或判斷函式 */
  expected: LabelExpected
  /** 顯示用的應有值（expected 是函式或正規表示式時建議給） */
  display?: string
  ai?: string
  prefix?: string
  match?: RegExp
  /** 沒掃到也可以通過 */
  optional?: boolean
}

export type LabelFieldStatus = 'pending' | 'match' | 'mismatch'
export type LabelVerifyStatus = 'pending' | 'pass' | 'fail'

export interface LabelFieldResult {
  field: LabelField
  value: string | null
  status: LabelFieldStatus
}

export interface LabelVerifyResult {
  status: LabelVerifyStatus
  items: LabelFieldResult[]
  mismatched: LabelFieldResult[]
  /** 還沒掃到的必要欄位 */
  missing: LabelFieldResult[]
}

export interface LabelExtractOptions {
  /** 掃描槍用來代替 GS 的字元 */
  separator?: string
}

/** 從一個條碼取出各欄位的值；對不上任何欄位時回傳空陣列 */
export function extractLabelValues(code: string, fields: LabelField[], options: LabelExtractOptions = {}): Array<{ key: string; value: string }> {
  const raw = code.trim()
  if (!raw) return []
  const out: Array<{ key: string; value: string }> = []
  const taken = new Set<string>()

  if (fields.some((f) => f.ai)) {
    const gs1 = parseGs1(raw, { separator: options.separator })
    if (gs1.ok && gs1.elements.length) {
      for (const f of fields) {
        const el = f.ai ? gs1.elements.find((e) => e.ai === f.ai) : undefined
        if (el) {
          out.push({ key: f.key, value: String(el.value) })
          taken.add(f.key)
        }
      }
      if (out.length) return out
    }
  }

  // 前綴：較長的先比（'1T' 要比 'T' 先）
  const byPrefix = fields.filter((f) => f.prefix && !taken.has(f.key)).sort((a, b) => (b.prefix as string).length - (a.prefix as string).length)
  for (const f of byPrefix) {
    const p = f.prefix as string
    if (raw.toUpperCase().startsWith(p.toUpperCase()) && raw.length > p.length) return [{ key: f.key, value: raw.slice(p.length).trim() }]
  }

  for (const f of fields) {
    if (!f.match || taken.has(f.key)) continue
    const re = new RegExp(f.match.source, f.match.flags.replace('g', ''))
    const m = re.exec(raw)
    if (m) out.push({ key: f.key, value: (m[1] ?? m[0]).trim() })
  }
  return out
}

/** 一個欄位的值對不對 */
export function compareLabelValue(expected: LabelExpected, value: string): boolean {
  const v = value.trim()
  if (typeof expected === 'function') return expected(v)
  if (expected instanceof RegExp) return new RegExp(`^(?:${expected.source})$`, expected.flags.replace('g', '')).test(v)
  if (typeof expected === 'number') return v !== '' && Number(v) === expected
  return v.toUpperCase() === expected.trim().toUpperCase()
}

/** 比對所有欄位：有任何不符為 fail；必要欄位都掃到且相符為 pass；否則 pending */
export function verifyLabel(fields: LabelField[], values: Record<string, string>): LabelVerifyResult {
  const items: LabelFieldResult[] = fields.map((field) => {
    const value = values[field.key] ?? null
    const status: LabelFieldStatus = value === null ? 'pending' : compareLabelValue(field.expected, value) ? 'match' : 'mismatch'
    return { field, value, status }
  })
  const mismatched = items.filter((i) => i.status === 'mismatch')
  const missing = items.filter((i) => i.status === 'pending' && !i.field.optional)
  return { status: mismatched.length ? 'fail' : missing.length ? 'pending' : 'pass', items, mismatched, missing }
}
