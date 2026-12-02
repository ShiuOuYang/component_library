/**
 * 配方參數編輯（ChptRecipeEditor）的驗證、差異與標準值（golden recipe）比對。
 *
 * - 參數有型別（數字 / 文字 / 開關 / 選項）、單位、上下限、群組；關鍵參數（critical）修改時要填原因
 * - diffRecipe：列出兩份配方的差異（依參數順序）
 * - goldenDiff：與標準配方比較，數字參數可設容許差（tolerance）
 * - recipeAuditEntry：把一次儲存的變更轉成 ChptAuditTrail 的紀錄（原因寫進 note）
 */
import type { AuditEntry } from '@/components/library/shared/auditTrail'

export type RecipeParamType = 'number' | 'text' | 'boolean' | 'select'

export interface RecipeOption {
  value: string | number
  label: string
}

export interface RecipeParam {
  key: string
  label: string
  /** 群組（例如「溫區」「輸送」）；沒給的歸在同一組 */
  group?: string
  /** 預設 'number' */
  type?: RecipeParamType
  unit?: string
  min?: number
  max?: number
  step?: number
  /** select 的選項 */
  options?: RecipeOption[]
  /** 關鍵參數：修改時必須填原因 */
  critical?: boolean
  /** 可以留空（預設不行；開關型別不適用） */
  optional?: boolean
  /** 與標準值的容許差（絕對值）；差距在範圍內標示為「容許內」 */
  tolerance?: number
  description?: string
}

export type RecipeValues = Record<string, unknown>
export type RecipeIssue = 'required' | 'type' | 'min' | 'max' | 'option'

const typeOf = (p: RecipeParam): RecipeParamType => p.type ?? 'number'
const isEmpty = (v: unknown) => v === null || v === undefined || v === ''

/** 檢查單一參數值；合法時回傳 null */
export function validateRecipeValue(p: RecipeParam, v: unknown): RecipeIssue | null {
  const type = typeOf(p)
  if (type === 'boolean') return v === undefined || v === null || typeof v === 'boolean' ? null : 'type'
  if (isEmpty(v)) return p.optional ? null : 'required'
  if (type === 'number') {
    const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
    if (!Number.isFinite(n)) return 'type'
    if (p.min !== undefined && n < p.min) return 'min'
    if (p.max !== undefined && n > p.max) return 'max'
    return null
  }
  if (type === 'select') return (p.options ?? []).some((o) => String(o.value) === String(v)) ? null : 'option'
  return null
}

/** 所有不合法的參數（key → 問題） */
export function validateRecipe(params: RecipeParam[], values: RecipeValues): Record<string, RecipeIssue> {
  const out: Record<string, RecipeIssue> = {}
  for (const p of params) {
    const issue = validateRecipeValue(p, values[p.key])
    if (issue) out[p.key] = issue
  }
  return out
}

/** 兩個值是否相同：數字比數值（'1.0' 與 1 相同），空字串 / null / undefined 視為相同 */
export function sameRecipeValue(a: unknown, b: unknown): boolean {
  if (isEmpty(a) && isEmpty(b)) return true
  if (isEmpty(a) || isEmpty(b)) return false
  if (typeof a === 'number' || typeof b === 'number') {
    const na = Number(a)
    const nb = Number(b)
    if (Number.isFinite(na) && Number.isFinite(nb)) return na === nb
  }
  return String(a) === String(b)
}

export interface RecipeChange {
  key: string
  label: string
  from: unknown
  to: unknown
  critical: boolean
  /** 修改原因（關鍵參數必填） */
  reason?: string
}

/** from → to 的差異（依參數順序） */
export function diffRecipe(params: RecipeParam[], from: RecipeValues, to: RecipeValues): RecipeChange[] {
  return params
    .filter((p) => !sameRecipeValue(from[p.key], to[p.key]))
    .map((p) => ({ key: p.key, label: p.label, from: from[p.key], to: to[p.key], critical: !!p.critical }))
}

export type GoldenState = 'match' | 'within' | 'off' | 'none'

/** 與標準值比較：一樣（match）、在容許差內（within）、超出（off）；沒有標準值為 none */
export function goldenDiff(p: RecipeParam, value: unknown, golden: unknown): { state: GoldenState; delta: number | null } {
  if (golden === undefined) return { state: 'none', delta: null }
  if (typeOf(p) === 'number' && !isEmpty(value) && !isEmpty(golden)) {
    const delta = Number(value) - Number(golden)
    if (Number.isFinite(delta)) {
      // 去掉浮點誤差（例如 0.1 + 0.2）
      const d = Math.round(delta * 1e9) / 1e9
      if (d === 0) return { state: 'match', delta: 0 }
      return { state: p.tolerance !== undefined && Math.abs(d) <= p.tolerance ? 'within' : 'off', delta: d }
    }
  }
  return { state: sameRecipeValue(value, golden) ? 'match' : 'off', delta: null }
}

/** 依群組分組（群組依第一次出現的順序） */
export function groupRecipeParams(params: RecipeParam[]): { group: string; params: RecipeParam[] }[] {
  const map = new Map<string, RecipeParam[]>()
  for (const p of params) {
    const g = p.group ?? ''
    if (!map.has(g)) map.set(g, [])
    map.get(g)!.push(p)
  }
  return [...map].map(([group, list]) => ({ group, params: list }))
}

let seq = 0

/**
 * 一次儲存轉成一筆 ChptAuditTrail 紀錄：changes 為欄位層級的 from → to；
 * note 是整體說明加上每個有原因的變更（formatReason 決定格式，預設「名稱: 原因」）。
 */
export function recipeAuditEntry(
  changes: RecipeChange[],
  meta: { user: string; at?: number | string | Date; id?: string; target?: string; action?: string; note?: string },
  formatReason: (c: RecipeChange) => string = (c) => `${c.label}: ${c.reason!.trim()}`,
): AuditEntry {
  seq += 1
  const notes = [meta.note?.trim(), ...changes.filter((c) => c.reason?.trim()).map(formatReason)].filter(Boolean)
  const entry: AuditEntry = {
    id: meta.id ?? `rc${Date.now().toString(36)}${seq.toString(36)}`,
    at: meta.at ?? Date.now(),
    user: meta.user,
    action: meta.action ?? 'update',
    changes: changes.map((c) => ({ field: c.key, label: c.label, from: c.from, to: c.to })),
  }
  if (meta.target) entry.target = meta.target
  if (notes.length) entry.note = notes.join('\n')
  return entry
}
