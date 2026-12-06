/**
 * useAsync — 非同步資料的載入 / 錯誤 / 空 / 有資料四種狀態
 *
 * 每個清單頁都在寫同一段：loading 旗標、try/catch、資料是不是空的、重新整理時畫面要不要清空、
 * 使用者快速切換條件時舊的回應晚回來蓋掉新的。useAsync 一次處理：
 * - 只採用最後一次呼叫的結果；新的呼叫會 abort 上一次（fn 拿得到 AbortSignal）
 * - 重新載入時保留舊資料（refreshing），不會整塊閃成骨架
 * - status：'idle' | 'loading' | 'success' | 'empty' | 'error'
 * - watch 來源改變時自動重抓（例如篩選條件）
 *
 * 用法：
 * ```ts
 * const filters = reactive({ line: 'SMT' })
 * const orders = useAsync((signal) => api.orders(filters, { signal }), { watch: () => ({ ...filters }) })
 * // <ChptAsyncState :state="orders"> <template #default="{ data }"> … </template> </ChptAsyncState>
 * ```
 */
import { computed, getCurrentScope, onScopeDispose, readonly, ref, shallowRef, watch, type ComputedRef, type Ref, type WatchSource } from 'vue'

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'empty' | 'error'

export interface UseAsyncOptions<T> {
  /** 建立時馬上執行，預設 true */
  immediate?: boolean
  /** 初始資料 */
  initialData?: T
  /** 判斷資料是不是「空的」；預設 null / undefined / 空陣列 / 有 items 或 rows 且為空陣列 */
  isEmpty?: (data: T) => boolean
  /** 重新載入時保留舊資料（預設 true）；false 時一開始載入就清空 */
  keepPrevious?: boolean
  /** 這些來源改變時自動重新執行 */
  watch?: WatchSource | WatchSource[]
  /** watch 觸發時延遲多少毫秒（打字搜尋用），預設 0 */
  debounce?: number
  onSuccess?: (data: T) => void
  /** 失敗時呼叫（被 abort 的不算） */
  onError?: (error: unknown) => void
}

export interface UseAsyncReturn<T, A extends unknown[] = []> {
  data: Readonly<Ref<T | undefined>>
  error: Readonly<Ref<unknown>>
  /** 任何一次執行進行中 */
  loading: Readonly<Ref<boolean>>
  /** 還沒有任何資料時的載入（顯示骨架） */
  initialLoading: ComputedRef<boolean>
  /** 已有資料、正在重新載入（保留畫面，顯示細進度條） */
  refreshing: ComputedRef<boolean>
  status: ComputedRef<AsyncStatus>
  /** 執行；回傳結果（失敗或被新的呼叫取代時回傳 undefined） */
  execute: (...args: A) => Promise<T | undefined>
  /** 用上一次的參數重新執行 */
  reload: () => Promise<T | undefined>
  /** 取消進行中的執行 */
  abort: () => void
  /** 回到初始狀態 */
  reset: () => void
}

function isAbort(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError'
}

/** 預設的「空」判斷 */
export function isEmptyData(data: unknown): boolean {
  if (data == null) return true
  if (Array.isArray(data)) return data.length === 0
  if (typeof data === 'object') {
    const o = data as { items?: unknown; rows?: unknown; list?: unknown }
    for (const key of ['items', 'rows', 'list'] as const) {
      if (Array.isArray(o[key])) return (o[key] as unknown[]).length === 0
    }
  }
  return false
}

export function useAsync<T, A extends unknown[] = []>(
  fn: (signal: AbortSignal | undefined, ...args: A) => Promise<T> | T,
  options: UseAsyncOptions<T> = {},
): UseAsyncReturn<T, A> {
  const isEmpty = options.isEmpty ?? isEmptyData
  const data = shallowRef<T | undefined>(options.initialData)
  const error = shallowRef<unknown>(null)
  const loading = ref(false)
  /** 有沒有成功過（區分「還沒載入」與「載入後是空的」） */
  const settled = ref(options.initialData !== undefined)

  let seq = 0
  let ctrl: AbortController | null = null
  let lastArgs = [] as unknown as A
  let timer: ReturnType<typeof setTimeout> | null = null

  function abort(): void {
    seq++
    ctrl?.abort()
    ctrl = null
    loading.value = false
  }

  async function execute(...args: A): Promise<T | undefined> {
    ctrl?.abort()
    const id = ++seq
    lastArgs = args
    ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
    const signal = ctrl?.signal
    loading.value = true
    if (options.keepPrevious === false) {
      data.value = undefined
      settled.value = false
    }
    try {
      const result = await fn(signal, ...args)
      if (id !== seq) return undefined
      data.value = result
      error.value = null
      settled.value = true
      options.onSuccess?.(result)
      return result
    } catch (e) {
      if (id !== seq || isAbort(e)) return undefined
      error.value = e
      options.onError?.(e)
      return undefined
    } finally {
      if (id === seq) {
        loading.value = false
        ctrl = null
      }
    }
  }

  const reload = () => execute(...lastArgs)

  function reset(): void {
    abort()
    data.value = options.initialData
    error.value = null
    settled.value = options.initialData !== undefined
  }

  const initialLoading = computed(() => loading.value && !settled.value)
  const refreshing = computed(() => loading.value && settled.value)
  const status = computed<AsyncStatus>(() => {
    if (initialLoading.value) return 'loading'
    if (error.value && !loading.value) return 'error'
    if (!settled.value) return loading.value ? 'loading' : 'idle'
    return isEmpty(data.value as T) ? 'empty' : 'success'
  })

  if (options.watch) {
    const src = options.watch
    watch(Array.isArray(src) ? src : [src], () => {
      if (timer) clearTimeout(timer)
      const wait = options.debounce ?? 0
      if (wait > 0) {
        timer = setTimeout(() => {
          timer = null
          void reload()
        }, wait)
      } else {
        void reload()
      }
    }, { deep: true })
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      if (timer) clearTimeout(timer)
      abort()
    })
  }

  if (options.immediate !== false) void execute(...lastArgs)

  return {
    // computed 而不是 readonly(ref)：資料本身不要被包成深層唯讀代理
    data: computed(() => data.value),
    error: computed(() => error.value),
    loading: readonly(loading),
    initialLoading,
    refreshing,
    status,
    execute,
    reload,
    abort,
    reset,
  }
}

export default useAsync
