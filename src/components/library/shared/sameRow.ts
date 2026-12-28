import { isReactive } from 'vue'

export { rowMark, uniqueKeys } from '../charts/utils/trackItems'

/**
 * 資料定時更新之後，原本那一筆現在在哪裡（清單、選單、虛擬捲動共用）
 *
 * 用 key 認：編號、值；沒有編號的用內容。同樣的不只一筆時，取離原本位置最近的。
 */

/** 離第 at 筆最近、符合的那一筆；沒有就是 -1 */
export function nearest<T>(rows: readonly T[], at: number, is: (row: T) => boolean): number {
  for (let d = 0; d <= at || at + d < rows.length; d++) {
    if (at - d >= 0 && at - d < rows.length && is(rows[at - d])) return at - d
    if (d > 0 && at + d < rows.length && is(rows[at + d])) return at + d
  }
  return -1
}

/** 從第 at 筆往後（都不在了就往前）找第一筆還在的：原本是第 was 筆，現在是第 is 筆；全部換掉了是 null */
export function firstKept<T>(
  before: readonly T[],
  now: readonly T[],
  at: number,
  keyOf: (row: T) => unknown
): { was: number; is: number } | null {
  const from = Math.min(at, before.length - 1)
  if (from < 0) return null
  const row = before[from]
  // ✅ 最常見的是在後面加、從前面丟掉：那一筆還是同一個物件，不用整份比
  if (typeof row === 'object' && row !== null) {
    const is = now[from] === row ? from : now.indexOf(row)
    if (is >= 0) return { was: from, is }
  }
  const keys = now.map((r) => keyOf(r))
  const there = new Set(keys)
  const kept = (i: number) => there.has(keyOf(before[i]))
  let was = from
  while (was < before.length && !kept(was)) was++
  if (was === before.length) for (was = from - 1; was >= 0 && !kept(was); ) was--
  if (was < 0) return null
  const key = keyOf(before[was])
  return { was, is: nearest(keys, was, (k) => k === key) }
}

/** 原本插在第 index 個，現在是第幾個：接在它前面那一個的後面；那一個也不見了，再往前找。兩份都是 key */
export function keepIndex(before: readonly unknown[], now: readonly unknown[], index: number): number {
  for (let i = Math.min(index, before.length) - 1; i >= 0; i--) {
    const at = now.indexOf(before[i])
    if (at >= 0) return at + 1
  }
  return 0
}

/**
 * 內容一樣：每次抓回來都是新的物件、陣列，不能只看是不是同一個
 *
 * 給「外面換了就重來」的用：一樣的資料又來一次不算換了。函式、元件只看是不是同一個。
 */
export function sameContent(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => k in b && sameContent((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  )
}

/** 留一份更新前的：直接在原本的陣列上增減（push、splice）時，前後是同一個陣列，比不出差別 */
export const copyOf = <T>(rows: readonly T[]): readonly T[] => (isReactive(rows) ? [...rows] : rows)
