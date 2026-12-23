import { computed, watch, type WritableComputedRef } from 'vue'
import { useHoverKey } from './usePresent'

/**
 * 滑過（或鍵盤停著、手指點開）的那一個：照「第幾個」讀寫，記的是它的名稱
 *
 * 依數值排序的圖，資料定時更新後先後會變。只記第幾個的話，手指點開的提示框會自己換成別的項目。
 * 用這個的圖，畫面上的元素也要用同一個名稱當 key：滑鼠底下換了東西時，瀏覽器才會通知。
 *
 * @param keys 每一個的名稱，不重複（可能重複時先經過 uniqueKeys）
 * @param gone 它不在了：被拿掉、篩掉，或資料一時清空
 * @param moved 它還在，但資料更新後換了位置
 */
export function useItemCursor(keys: () => readonly string[], gone?: () => void, moved?: () => void): WritableComputedRef<number | null> {
  const key = useHoverKey(keys, gone)
  const cursor = computed<number | null>({
    get: () => (key.value === null ? null : keys().indexOf(key.value)),
    set: (i) => {
      key.value = i === null ? null : (keys()[i] ?? null)
    },
  })
  watch([key, cursor], ([now], [was]) => {
    if (now !== null && now === was) moved?.()
  })
  return cursor
}
