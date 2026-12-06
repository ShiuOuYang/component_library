/**
 * numberInRange - 數值是否落在區間內（ChptNumberRange 的 v-model 格式）
 *
 * - null 端視為不設限：[10, null] 是「10 以上」
 * - range 為 null 或兩端都是 null：一律 true（沒有設篩選條件）
 * - value 不是有限數字：有設條件時為 false
 *
 * ```ts
 * rows.filter((r) => numberInRange(r.qty, qtyRange.value))
 * ```
 */
export function numberInRange(value: number | null | undefined, range: readonly [number | null, number | null] | null | undefined): boolean {
  const lo = range?.[0] ?? null
  const hi = range?.[1] ?? null
  if (lo === null && hi === null) return true
  if (typeof value !== 'number' || !Number.isFinite(value)) return false
  if (lo !== null && value < lo) return false
  if (hi !== null && value > hi) return false
  return true
}
