import { computed, shallowRef, type ComputedRef } from 'vue'

/**
 * useOpenKeys — 樹、分組現在展開了哪些：只記使用者按過的，其他的照預設
 *
 * 記「展開的有哪些」的話，資料一更新就得整份重算，剛收起來的分組又全部打開。
 * 只記按過的就不用重算：按過的留著、新出現的照預設，先清空再載入的也還在。
 *
 * ```ts
 * const open = useOpenKeys({ initial: () => keysToDepth(props.data, props.expandDepth), all: () => allKeys(props.data) })
 * open.keys.value.has(row.key)
 * open.toggle(row.key)
 * ```
 */
export interface OpenKeysOptions {
  /** 沒按過時展開哪些（前幾層） */
  initial: () => Iterable<string>
  /** 展得開的全部 */
  all: () => Iterable<string>
}

export interface OpenKeys {
  /** 展開的；按過的那些可能已經不在資料裡 */
  keys: ComputedRef<ReadonlySet<string>>
  /** 打開或收起這幾個 */
  set: (keys: Iterable<string>, open: boolean) => void
  toggle: (key: string) => void
  /** 全部展開、全部收起：之後新出現的也一樣 */
  expandAll: () => void
  collapseAll: () => void
  /** 回到預設 */
  reset: () => void
}

export function useOpenKeys({ initial, all }: OpenKeysOptions): OpenKeys {
  const rest = shallowRef<() => Iterable<string>>(initial)
  const chosen = shallowRef<ReadonlyMap<string, boolean>>(new Map())
  const keys = computed(() => {
    const open = new Set(rest.value())
    for (const [key, on] of chosen.value) {
      if (on) open.add(key)
      else open.delete(key)
    }
    return open
  })
  const set = (list: Iterable<string>, open: boolean) => {
    const next = new Map(chosen.value)
    for (const key of list) next.set(key, open)
    chosen.value = next
  }
  const start = (from: () => Iterable<string>) => {
    rest.value = from
    chosen.value = new Map()
  }
  return {
    keys,
    set,
    toggle: (key) => set([key], !keys.value.has(key)),
    expandAll: () => start(all),
    collapseAll: () => start(() => []),
    reset: () => start(initial),
  }
}
