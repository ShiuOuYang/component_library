import { computed, shallowRef, type WritableComputedRef } from 'vue'

/**
 * 掃到、選到之後先拿著，等確認的那一筆（料件、機台、人員）。
 *
 * 等的時候資料可能更新：單價改了、別站剛抄過同一個表。記的是哪一筆，不是掃到那一刻的內容，
 * 畫面上、確認時用的都是現在的。已經不在資料裡的留著最後看到的，填到一半的不會不見。
 *
 * ```ts
 * const pending = useHeldItem(() => props.meters, (m) => m.id)
 * pending.value = findMeter(props.meters, code)
 * ```
 */
export function useHeldItem<T extends object>(rows: () => readonly T[], keyOf: (row: T) => unknown): WritableComputedRef<T | null> {
  const held = shallowRef<T | null>(null)
  return computed<T | null>({
    get: (last) => {
      const item = held.value
      if (!item) return null
      const key = keyOf(item)
      return rows().find((row) => keyOf(row) === key) ?? (last && keyOf(last) === key ? last : item)
    },
    set: (item) => {
      held.value = item
    },
  })
}
