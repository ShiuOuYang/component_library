import { computed, type ComputedRef } from 'vue'
import { copyOf, rowMark } from './sameRow'

/**
 * useRowKeys — 沒有編號的列也有穩定的 key
 *
 * v-for 用第幾列當 key 的話，前面多一筆，下面每一列的輸入框、焦點都換成別筆的；用物件當 key 的話，
 * 資料更新（或外面每打一個字就換一個新物件）時整列重建，打到一半的字和焦點不見。
 * 這裡記住每一列的 key，更新後照 matchRows 認出是同一列的沿用。
 *
 * ```ts
 * const keys = useRowKeys(() => props.items, (item) => item.id)
 * // <li v-for="(item, i) in props.items" :key="keys[i]">
 * ```
 */
export function useRowKeys<T>(rows: () => readonly T[], idOf?: (row: T) => unknown): ComputedRef<readonly number[]> {
  let made = 0
  const held = computed<{ rows: readonly T[]; keys: number[] }>((before) => {
    const now = copyOf(rows())
    return { rows: now, keys: matchRows(before?.rows ?? [], now, idOf).map((was) => (was < 0 ? ++made : before!.keys[was])) }
  })
  return computed(() => held.value.keys)
}

/**
 * 更新後的每一列原本是第幾列；新的是 -1。依序認：
 *
 * 1. 編號一樣。有編號的只看編號，不同就是別的一列；沒有編號的才往下認
 * 2. 同一個物件
 * 3. 內容一樣；同樣內容的不只一列時，同一個位置的優先，再來是離最近的
 * 4. 旁邊那一列認出來了，原本在它旁邊的還沒有人認：就是它，內容改了（正在打字的那一列）
 * 5. 剩下的看位置
 */
export function matchRows<T>(before: readonly T[], now: readonly T[], idOf?: (row: T) => unknown): number[] {
  const from = now.map(() => -1)
  /** 還沒有人認的 */
  const free = new Set(before.keys())
  const id = (row: T) => idOf?.(row) ?? undefined
  const take = (i: number, was: number) => {
    if (from[i] < 0 && free.delete(was)) from[i] = was
  }
  /** 照 keyOf 對起來；undefined 的不認 */
  const match = (keyOf: (row: T) => unknown) => {
    if (!free.size || !from.includes(-1)) return
    const old = before.map((row, i) => (free.has(i) ? keyOf(row) : undefined))
    const keys = now.map((row, i) => (from[i] < 0 ? keyOf(row) : undefined))
    keys.forEach((key, i) => {
      if (key !== undefined && old[i] === key) take(i, i)
    })
    const places = new Map<unknown, number[]>()
    old.forEach((key, was) => {
      if (key === undefined || !free.has(was)) return
      const same = places.get(key)
      if (same) same.push(was)
      else places.set(key, [was])
    })
    keys.forEach((key, i) => {
      const left = from[i] < 0 ? places.get(key) : undefined
      if (left?.length) take(i, left.splice(left.reduce((best, was, n) => (Math.abs(was - i) < Math.abs(left[best] - i) ? n : best), 0), 1)[0])
    })
  }
  /** 沒有編號的才用猜的 */
  const guess = (i: number, was: number) => {
    if (free.has(was) && id(before[was]) === undefined && id(now[i]) === undefined) take(i, was)
  }
  match(id)
  match((row) => (typeof row === 'object' && row !== null && id(row) === undefined ? row : undefined))
  match((row) => (id(row) === undefined ? rowMark(row) : undefined))
  now.forEach((_, i) => i && from[i - 1] >= 0 && guess(i, from[i - 1] + 1))
  for (let i = now.length - 2; i >= 0; i--) guess(i, from[i + 1] - 1)
  now.forEach((_, i) => guess(i, i))
  return from
}
