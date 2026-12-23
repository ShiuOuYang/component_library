import { computed, ref, watch, type Ref, type WritableComputedRef } from 'vue'

/**
 * 選取的名稱，只算這批資料裡真的有的（單選為 string | null，複選為 string[]）
 *
 * 只看「有沒有選東西」的話，資料換了一批之後沒有一個是選取的，其他的就全部一直是淡的。
 * 不在的名稱仍然記著：重新載入常常先清空再填回來，資料回來時還是選取的。
 */
export function usePresent<T extends string | null | string[]>(held: Ref<T>, keys: () => readonly string[]): WritableComputedRef<T> {
  const known = computed(() => new Set(keys()))
  return computed<T>({
    get: () => {
      const v: string | null | string[] = held.value
      if (Array.isArray(v)) return v.filter((key) => known.value.has(key)) as T
      return (v !== null && known.value.has(v) ? v : null) as T
    },
    set: (v) => {
      held.value = v
    },
  })
}

/**
 * 滑過（或鍵盤停著、手指點到）的那一個，記它的名稱；不在資料裡了就放掉
 *
 * 瀏覽器拿掉滑鼠底下的元素時不會送 mouseleave：不放掉的話，資料回來時會自己亮起來。
 *
 * @param gone 它不在了：被拿掉、篩掉，或資料一時清空
 */
export function useHoverKey(keys: () => readonly string[], gone?: () => void): WritableComputedRef<string | null> {
  const held = ref<string | null>(null)
  const key = usePresent(held, keys)
  watch(
    () => held.value !== null && key.value === null,
    (lost) => {
      if (!lost) return
      held.value = null
      gone?.()
    },
  )
  return key
}
