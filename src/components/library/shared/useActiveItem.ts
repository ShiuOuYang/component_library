import { computed, shallowRef, watch, type ComputedRef, type WritableComputedRef } from 'vue'
import { copyOf, firstKept, nearest } from './sameRow'

/**
 * useActiveItem — 「停在哪一項」跟著那一項走，不是記第幾個
 *
 * 清單開著、用方向鍵停在某一項時，選項剛好更新了（前面多一筆、順序變了）。只記「第幾個」的話，
 * 反白會換到別的項目上，接著按 Enter 就選錯。
 *
 * ```ts
 * const active = useActiveItem(() => rows.value, { keyOf: (row) => row.id, skip: (row) => row.disabled })
 * active.reset()                            // 打開時：停在預設的那一個
 * active.index.value = active.next(1)       // 按 ↓
 * active.index.value                        // 那一項現在是第幾個；不見了是 -1，按 Enter 不會選到別的
 * ```
 */
export interface ActiveItemOptions<T> {
  /** 用什麼認：編號、值 */
  keyOf: (row: T) => unknown
  /** 停不住的（停用） */
  skip?: (row: T) => boolean | undefined
  /** 還沒自己移過時停在第幾個（first 是第一個停得住的）；一開始沒有資料的，載入後才停過去 */
  initial?: (first: number) => number
  /**
   * 焦點真的在項目上的（選單、工具列）才要：那一項不見了時 useKeepFocus 把焦點停在 box 上，
   * 又回來了（重新載入時先清空）就用 focus 放回去
   */
  back?: { box: () => Element | null | undefined; focus: (index: number) => void }
}

export interface ActiveItem {
  /** 停著的是第幾個；沒有停在任何一個是 -1。設定它就是「自己移過了」 */
  index: WritableComputedRef<number>
  /** 停著的是誰：要捲過去、要報讀的看這個，資料更新時不會變 */
  key: ComputedRef<unknown>
  /** 往這個方向走，從第幾個算起；停著的那一項不見了時，加一格剛好是補上它位置的那一個 */
  from: (dir: number) => number
  /** 往前（-1）、往後（1）一項是第幾個：跳過停不住的、頭尾相接；都停不住是 -1 */
  next: (dir: 1 | -1) => number
  /** 第一個（1）、最後一個（-1）停得住的 */
  first: (dir?: 1 | -1) => number
  /** 回到預設的那一個（剛打開、換了搜尋字） */
  reset: () => void
  /** 自己移過了（方向鍵、滑鼠） */
  moved: () => boolean
}

export function useActiveItem<T>(rows: () => readonly T[], { keyOf, skip, initial, back }: ActiveItemOptions<T>): ActiveItem {
  /** at：最後一次看到它是第幾個；它不見了以後，是補上它位置的那一個 */
  const held = shallowRef<{ key: unknown; at: number } | null>(null)
  /** 停在預設的，還沒自己移過 */
  const untouched = shallowRef(false)
  /** 上一次看到的全部：剛停過去就更新了也比得出來 */
  let seen: readonly T[] = []

  const stay = (i: number) => {
    seen = copyOf(rows())
    const row = seen[i]
    held.value = row === undefined ? null : { key: keyOf(row), at: i }
  }
  const index = computed<number>({
    get: () => {
      const mine = held.value
      return mine ? nearest(rows(), mine.at, (row) => keyOf(row) === mine.key) : -1
    },
    set: (i) => {
      untouched.value = false
      stay(i)
    },
  })

  watch(
    () => (held.value || untouched.value ? copyOf(rows()) : null),
    (now) => {
      const mine = held.value
      if (!now) return
      // 打開時還沒有資料的：現在有了
      if (!mine) return start()
      const before = seen
      seen = now
      if (now === before || (now[mine.at] !== undefined && keyOf(now[mine.at]) === mine.key)) return
      const kept = firstKept(before, now, mine.at, keyOf)
      // 往前才找到的是它前面的那一個：補上來的在後一個
      const at = kept ? (kept.was < mine.at ? kept.is + 1 : kept.is) : 0
      if (at !== mine.at) held.value = { key: mine.key, at }
    }
  )

  if (back) {
    watch(index, (i) => {
      if (i >= 0 && document.activeElement === back.box()) back.focus(i)
    }, { flush: 'post' })
  }

  const from = (dir: number): number => {
    if (index.value >= 0) return index.value
    if (!held.value) return dir > 0 ? -1 : rows().length
    return dir > 0 ? held.value.at - 1 : held.value.at
  }
  const seek = (start: number, dir: 1 | -1): number => {
    const list = rows()
    const n = list.length
    for (let k = 0; k < n; k++) {
      const i = (start + dir * k + n * 2) % n
      if (!skip?.(list[i])) return i
    }
    return -1
  }

  const first = (dir: 1 | -1 = 1) => seek(dir > 0 ? 0 : rows().length - 1, dir)
  const start = () => stay(initial?.(first()) ?? -1)

  return {
    index,
    key: computed(() => held.value?.key),
    from,
    next: (dir) => seek(from(dir) + dir, dir),
    first,
    reset: () => {
      untouched.value = true
      start()
    },
    moved: () => !untouched.value,
  }
}
