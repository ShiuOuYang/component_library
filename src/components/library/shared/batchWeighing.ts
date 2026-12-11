/**
 * 配料秤重（ChptBatchWeighing）：一個配方有好幾種原料，依序掃原料確認拿對料，再秤到目標重量 ± 容差。
 *
 * 累加模式（cumulative）：所有原料倒進同一個容器，不每次扣重，這一種原料的淨重 = 秤上總重 − 前面已秤的總和。
 * 扣重模式（tare）：每種原料各自秤（秤已經扣好容器），讀值就是這一種的重量。
 * 所有函式都是純函式，不改動傳入的資料。
 */

export interface BatchIngredient {
  id: string
  /** 原料名稱 */
  name: string
  /** 料號：掃到的條碼要以它開頭 */
  code?: string
  /** 目標重量 */
  target: number
  /** 容差（絕對值，與重量同單位） */
  tolerance?: number
  /** 容差（目標的百分比）；兩個都給時取比較嚴的 */
  tolerancePct?: number
}

export interface BatchLine {
  ingredientId: string
  /** 掃到的原料條碼（批號） */
  lot?: string
  /** 這一種原料的淨重 */
  net: number
  /** 時間（epoch 毫秒） */
  at: number
}

export type BatchWeightStatus = 'empty' | 'under' | 'ok' | 'over'

export type BatchMode = 'cumulative' | 'tare'

/** 這一種原料的上下限 */
export function ingredientLimits(ing: BatchIngredient): { min: number; max: number } {
  const tols: number[] = []
  if (ing.tolerance !== undefined) tols.push(Math.abs(ing.tolerance))
  if (ing.tolerancePct !== undefined) tols.push((Math.abs(ing.tolerancePct) / 100) * Math.abs(ing.target))
  const tol = tols.length ? Math.min(...tols) : 0
  return { min: ing.target - tol, max: ing.target + tol }
}

/** 判定重量；小於 1% 目標視為還沒放料 */
export function batchWeightStatus(net: number | null, ing: BatchIngredient): BatchWeightStatus {
  if (net === null || !Number.isFinite(net) || net <= Math.abs(ing.target) * 0.01) return 'empty'
  const { min, max } = ingredientLimits(ing)
  const eps = 1e-9
  if (net < min - eps) return 'under'
  if (net > max + eps) return 'over'
  return 'ok'
}

/** 已秤的總重 */
export function batchTotal(lines: readonly BatchLine[]): number {
  return lines.reduce((sum, l) => sum + l.net, 0)
}

/** 從秤上讀值算出目前這一種原料的淨重 */
export function currentNet(gross: number, lines: readonly BatchLine[], mode: BatchMode): number {
  return mode === 'cumulative' ? gross - batchTotal(lines) : gross
}

export interface BatchProgress {
  /** 目前要秤的原料；全部完成為 null */
  current: BatchIngredient | null
  index: number
  done: number
  complete: boolean
  /** 配方目標總重、已秤總重 */
  targetTotal: number
  weighedTotal: number
}

/** 依配方順序，第一種還沒秤的就是目前這一種 */
export function batchProgress(ingredients: readonly BatchIngredient[], lines: readonly BatchLine[]): BatchProgress {
  const weighed = new Set(lines.map((l) => l.ingredientId))
  const index = ingredients.findIndex((i) => !weighed.has(i.id))
  const done = ingredients.filter((i) => weighed.has(i.id)).length
  return {
    current: index >= 0 ? ingredients[index] : null,
    index,
    done,
    complete: ingredients.length > 0 && index < 0,
    targetTotal: ingredients.reduce((s, i) => s + i.target, 0),
    weighedTotal: batchTotal(lines),
  }
}

/** 預設的料號比對：去掉空白、不分大小寫，條碼以料號開頭 */
export function matchesMaterial(code: string, ing: BatchIngredient): boolean {
  if (!ing.code) return true
  return code.trim().toUpperCase().startsWith(ing.code.trim().toUpperCase())
}
