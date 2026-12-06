/**
 * useAutosave — 自動儲存（草稿、設定頁、長表單）
 *
 * ```ts
 * const form = reactive({ title: '', note: '' })
 * const autosave = useAutosave(() => form, (value, { signal }) => api.saveDraft(id, value, { signal }))
 * // <ChptSaveStatus :state="autosave" />
 * ```
 * - 停止編輯 `debounce` 毫秒後儲存；一直打字時最久 `maxWait` 毫秒也會存一次
 * - 一次只送一個請求；儲存中又有變更，存完再送最新的一版（中間版本直接略過）
 * - 內容跟上次存的一樣就不送（深比較，改回原值不算變更）
 * - 失敗自動重試 `retries` 次（間隔 2、4、8 秒…），仍失敗就停在 error，等使用者按「重試」或再次修改
 * - 離線時不送，恢復連線後立刻補存
 * - 還有沒存的變更時離開頁面會提醒（`guardUnload`）；元件卸載時把沒存的變更送出去（`flushOnDispose`）
 */
import { computed, getCurrentScope, onScopeDispose, readonly, ref, shallowRef, toRaw, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref, type WatchSource } from 'vue'

export type AutosaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error' | 'offline'

export interface UseAutosaveOptions {
  /** 停止變更後多久儲存（毫秒），預設 1000 */
  debounce?: number
  /** 連續變更時最久多久一定儲存一次（毫秒），預設 10000；0 表示不限制 */
  maxWait?: number
  /** 失敗後自動重試幾次，預設 3 */
  retries?: number
  /** 第一次重試的等待時間（毫秒），之後每次加倍，預設 2000 */
  retryDelay?: number
  /** 是否啟用（例如唯讀模式時關掉） */
  enabled?: MaybeRefOrGetter<boolean>
  /** 有沒存的變更時，關閉或重新整理頁面要不要提醒，預設 true */
  guardUnload?: boolean
  /** 卸載時把沒存的變更送出去，預設 true */
  flushOnDispose?: boolean
  /** 比較用的序列化；預設 JSON.stringify */
  serialize?: (value: unknown) => string
  onSaved?: (value: unknown) => void
  onError?: (error: unknown) => void
}

export interface UseAutosaveReturn {
  status: ComputedRef<AutosaveStatus>
  /** 有還沒存成功的變更 */
  dirty: ComputedRef<boolean>
  saving: Readonly<Ref<boolean>>
  /** 最後一次存成功的時間（ms） */
  lastSavedAt: Readonly<Ref<number | null>>
  error: Readonly<Ref<unknown>>
  online: Readonly<Ref<boolean>>
  /** 立刻儲存（略過等待）；回傳是否成功（沒有變更時回傳 true） */
  flush: () => Promise<boolean>
  /** 失敗後手動重試 */
  retry: () => Promise<boolean>
  /** 把目前內容當成「已儲存」（例如剛從伺服器載入、或使用者放棄變更） */
  reset: () => void
}

/** ChptSaveStatus 的 state：直接傳 useAutosave 的回傳值，或自己組（欄位可以是 ref 或一般值） */
export interface SaveStatusSource {
  status: AutosaveStatus | Readonly<Ref<AutosaveStatus>>
  lastSavedAt?: number | null | Readonly<Ref<number | null>>
  error?: unknown
  retry?: () => unknown
}

function isAbort(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError'
}

/** 存一份當下的內容：送出後使用者繼續改，不會改到正在送的那份（reactive 要先 toRaw，Proxy 不能 structuredClone） */
function snapshot<T>(value: T): T {
  try {
    return typeof structuredClone === 'function' ? structuredClone(value) : (JSON.parse(JSON.stringify(value)) as T)
  } catch {
    return JSON.parse(JSON.stringify(value)) as T
  }
}

export function useAutosave<T>(
  source: WatchSource<T> | (() => T),
  save: (value: T, context: { signal: AbortSignal }) => unknown,
  options: UseAutosaveOptions = {},
): UseAutosaveReturn {
  const debounce = options.debounce ?? 1000
  const maxWait = options.maxWait ?? 10000
  const retries = options.retries ?? 3
  const retryDelay = options.retryDelay ?? 2000
  const serialize = options.serialize ?? ((v: unknown) => JSON.stringify(v) ?? '')
  const enabled = () => (options.enabled === undefined ? true : !!toValue(options.enabled))
  /** 讀目前內容（reactive，序列化時會追蹤到每個欄位） */
  const read = (): T => (typeof source === 'function' ? (source as () => T)() : toValue(source as Ref<T>))

  const online = ref(typeof navigator === 'undefined' ? true : navigator.onLine !== false)
  const saving = ref(false)
  const lastSavedAt = ref<number | null>(null)
  const error = shallowRef<unknown>(null)
  /** 上次存成功（或 reset）的內容 */
  const savedKey = ref(serialize(read()))
  /** 目前內容 */
  const currentKey = ref(savedKey.value)
  const dirty = computed(() => currentKey.value !== savedKey.value)

  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let maxTimer: ReturnType<typeof setTimeout> | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let attempt = 0
  let inflight: Promise<boolean> | null = null
  let controller: AbortController | null = null
  let disposed = false

  function clearTimers(): void {
    if (debounceTimer) clearTimeout(debounceTimer)
    if (maxTimer) clearTimeout(maxTimer)
    debounceTimer = null
    maxTimer = null
  }
  function clearRetry(): void {
    if (retryTimer) clearTimeout(retryTimer)
    retryTimer = null
  }

  /** 送出目前內容；儲存中再呼叫會在這次存完後接著送 */
  async function run(): Promise<boolean> {
    clearTimers()
    if (inflight) {
      await inflight
      return dirty.value ? run() : !error.value
    }
    if (!dirty.value) return true
    if (!online.value || (!enabled() && !disposed)) return false
    const value = snapshot(toRaw(read()))
    const key = serialize(value)
    const ctrl = new AbortController()
    controller = ctrl
    saving.value = true
    inflight = (async () => {
      try {
        await save(value, { signal: ctrl.signal })
        savedKey.value = key
        lastSavedAt.value = Date.now()
        error.value = null
        attempt = 0
        clearRetry()
        options.onSaved?.(value)
        return true
      } catch (e) {
        if (isAbort(e)) return false
        error.value = e
        options.onError?.(e)
        if (attempt < retries && !disposed) {
          const wait = retryDelay * 2 ** attempt
          attempt++
          clearRetry()
          retryTimer = setTimeout(() => {
            retryTimer = null
            void run()
          }, wait)
        }
        return false
      } finally {
        if (controller === ctrl) controller = null
        saving.value = false
      }
    })()
    const ok = await inflight
    inflight = null
    // 儲存中又改了：接著送最新的一版
    if (ok && dirty.value && !disposed) schedule()
    return ok
  }

  function schedule(): void {
    if (!enabled() || disposed) return
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => void run(), Math.max(0, debounce))
    if (maxWait > 0 && !maxTimer) maxTimer = setTimeout(() => void run(), maxWait)
  }

  watch(
    () => serialize(read()),
    (key) => {
      currentKey.value = key
      if (!dirty.value) {
        clearTimers()
        return
      }
      // 使用者又改了：重新計算重試次數
      attempt = 0
      clearRetry()
      schedule()
    },
  )

  watch(enabled, (on) => {
    if (on && dirty.value) schedule()
    if (!on) clearTimers()
  })

  // ---- 連線 ----
  function onOnline(): void {
    online.value = true
    if (dirty.value) void run()
  }
  function onOffline(): void {
    online.value = false
  }
  function onBeforeUnload(e: BeforeUnloadEvent): void {
    if (!dirty.value && !saving.value) return
    e.preventDefault()
    // 舊版瀏覽器需要設定 returnValue 才會跳出提醒
    e.returnValue = ''
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    if (options.guardUnload !== false) window.addEventListener('beforeunload', onBeforeUnload)
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      clearTimers()
      clearRetry()
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline)
        window.removeEventListener('offline', onOffline)
        window.removeEventListener('beforeunload', onBeforeUnload)
      }
      disposed = true
      if (options.flushOnDispose !== false && dirty.value && online.value && !inflight) void run()
    })
  }

  const status = computed<AutosaveStatus>(() => {
    if (saving.value) return 'saving'
    if (dirty.value && !online.value) return 'offline'
    if (error.value && dirty.value) return 'error'
    if (dirty.value) return 'pending'
    return lastSavedAt.value === null ? 'idle' : 'saved'
  })

  function reset(): void {
    clearTimers()
    clearRetry()
    controller?.abort()
    attempt = 0
    error.value = null
    savedKey.value = serialize(read())
    currentKey.value = savedKey.value
  }

  return {
    status,
    dirty,
    saving: readonly(saving),
    lastSavedAt: readonly(lastSavedAt),
    error: readonly(error),
    online: readonly(online),
    flush: () => run(),
    retry: () => {
      attempt = 0
      clearRetry()
      return run()
    },
    reset,
  }
}

export default useAutosave
