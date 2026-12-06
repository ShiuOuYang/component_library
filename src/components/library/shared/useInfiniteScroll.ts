/**
 * useInfiniteScroll — 分頁載入（捲到底載下一頁）的狀態
 *
 * ```ts
 * const feed = useInfiniteScroll((page, { signal }) => api.logs({ page, size: 20, line: line.value }, { signal }), {
 *   pageSize: 20,
 *   watch: line, // 條件改變：清空並從第一頁重新載入
 * })
 * // <ChptList v-bind="feed.bind.value" infinite />
 * ```
 * - load 回傳陣列，或 `{ items, hasMore?, total? }`；沒給 hasMore 時，拿到的筆數少於 pageSize（或 0 筆）就算到底
 * - 一次只載一頁；載入中再呼叫 loadMore 會拿到同一個 Promise
 * - 條件改變（watch）或 reset()：取消進行中的請求、清空、重新從第一頁載入；舊請求晚回來也不會混進新結果
 * - 失敗停在 error，不會一直重打；retry()（或 ChptList 的「重試」）再載同一頁
 */
import { computed, getCurrentScope, onScopeDispose, ref, shallowRef, watch as vueWatch, type ComputedRef, type Ref, type WatchSource } from 'vue'

export interface InfinitePage<T> {
  items: T[]
  /** 還有沒有下一頁；不給時依 pageSize 判斷 */
  hasMore?: boolean
  /** 總筆數（知道的話，顯示「共 N 筆」） */
  total?: number
}

export interface UseInfiniteScrollOptions {
  /** 每頁筆數；用來判斷是不是最後一頁（拿到的比這個少就是到底了） */
  pageSize?: number
  /** 第一頁的頁碼，預設 1（有些 API 從 0 開始） */
  initialPage?: number
  /** 建立時馬上載第一頁，預設 true */
  immediate?: boolean
  /** 這些值改變時清空並重新載入（篩選條件、搜尋字） */
  watch?: WatchSource | WatchSource[]
  onError?: (error: unknown) => void
}

export interface UseInfiniteScrollReturn<T> {
  items: Readonly<Ref<T[]>>
  /** 最後載入成功的頁碼（還沒載過時是 initialPage - 1） */
  page: Readonly<Ref<number>>
  loading: Readonly<Ref<boolean>>
  error: Readonly<Ref<unknown>>
  /** 已經沒有下一頁 */
  done: Readonly<Ref<boolean>>
  total: Readonly<Ref<number | null>>
  /** 到底了而且一筆都沒有 */
  empty: ComputedRef<boolean>
  /** 載下一頁；回傳是否成功（已到底、或被取消時回傳 false） */
  loadMore: () => Promise<boolean>
  /** 失敗後再載一次同一頁 */
  retry: () => Promise<boolean>
  /** 清空並重新載入第一頁 */
  reset: () => Promise<boolean>
  /** 直接 v-bind 到 ChptList：items、loading、hasMore、error 與 onLoadMore */
  bind: ComputedRef<{ items: T[]; loading: boolean; hasMore: boolean; error: unknown; onLoadMore: () => void }>
}

function isAbort(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError'
}

export function useInfiniteScroll<T>(
  load: (page: number, context: { signal: AbortSignal }) => Promise<T[] | InfinitePage<T>>,
  options: UseInfiniteScrollOptions = {},
): UseInfiniteScrollReturn<T> {
  const initialPage = options.initialPage ?? 1
  const items = shallowRef<T[]>([])
  const page = ref(initialPage - 1)
  const loading = ref(false)
  const error = shallowRef<unknown>(null)
  const done = ref(false)
  const total = ref<number | null>(null)

  /** 每次 reset 加一；晚回來的舊請求比對不上就丟掉 */
  let generation = 0
  let controller: AbortController | null = null
  let inflight: Promise<boolean> | null = null

  function loadMore(): Promise<boolean> {
    if (inflight) return inflight
    if (done.value) return Promise.resolve(false)
    const gen = generation
    const next = page.value + 1
    const ctrl = new AbortController()
    controller = ctrl
    loading.value = true
    error.value = null
    const run = (async () => {
      try {
        const res = await load(next, { signal: ctrl.signal })
        if (gen !== generation) return false
        const pageItems = Array.isArray(res) ? res : (res?.items ?? [])
        const hasMore = Array.isArray(res) ? undefined : res?.hasMore
        if (!Array.isArray(res) && typeof res?.total === 'number') total.value = res.total
        items.value = [...items.value, ...pageItems]
        page.value = next
        done.value =
          hasMore === false ||
          (hasMore === undefined && (pageItems.length === 0 || (!!options.pageSize && pageItems.length < options.pageSize))) ||
          (total.value !== null && items.value.length >= total.value)
        return true
      } catch (e) {
        if (gen !== generation || isAbort(e)) return false
        error.value = e
        options.onError?.(e)
        return false
      } finally {
        if (gen === generation) {
          loading.value = false
          inflight = null
          if (controller === ctrl) controller = null
        }
      }
    })()
    inflight = run
    return run
  }

  function reset(): Promise<boolean> {
    generation++
    controller?.abort()
    controller = null
    inflight = null
    items.value = []
    page.value = initialPage - 1
    done.value = false
    error.value = null
    total.value = null
    loading.value = false
    return loadMore()
  }

  function retry(): Promise<boolean> {
    error.value = null
    return loadMore()
  }

  if (options.watch) {
    const sources = Array.isArray(options.watch) ? options.watch : [options.watch]
    vueWatch(sources, () => void reset(), { deep: true })
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      generation++
      controller?.abort()
    })
  }

  if (options.immediate !== false) void loadMore()

  const empty = computed(() => done.value && items.value.length === 0)
  const bind = computed(() => ({
    items: items.value,
    loading: loading.value,
    hasMore: !done.value,
    error: error.value,
    onLoadMore: () => {
      void (error.value ? retry() : loadMore())
    },
  }))

  return { items, page, loading, error, done, total, empty, loadMore, retry, reset, bind }
}

export default useInfiniteScroll
