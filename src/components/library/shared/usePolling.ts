/**
 * usePolling — 定時重新抓資料（看板自動更新）
 *
 * 比 setInterval 多做的事：
 * - 不重疊：上一次還沒回來不會再發；間隔從「上一次完成」開始算
 * - 分頁在背景時暫停，切回前景時若已經過了間隔就馬上更新
 * - 斷線時暫停，恢復連線時馬上更新
 * - 失敗時拉長間隔重試（間隔 × 2、× 4 … 最多 maxBackoff），成功後恢復
 * - 停止 / 元件卸載時 abort 進行中的請求（fn 會拿到 AbortSignal）
 *
 * 用法：
 * ```ts
 * const interval = ref(30_000)       // 0 = 關閉自動更新
 * const { refresh, lastUpdated, loading, error } = usePolling((signal) => load(signal), { interval })
 * ```
 */
import { getCurrentScope, onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

export type PollingPauseReason = 'hidden' | 'offline' | 'manual' | null

export interface UsePollingOptions {
  /** 間隔（毫秒）；0 或負數 = 不自動更新（仍可手動 refresh） */
  interval: MaybeRefOrGetter<number>
  /** 開始時先抓一次，預設 true */
  immediate?: boolean
  /** 分頁在背景時暫停，預設 true */
  pauseWhenHidden?: boolean
  /** 斷線時暫停，預設 true */
  pauseWhenOffline?: boolean
  /** 失敗後下一次間隔的上限（毫秒），預設 5 分鐘；設 0 不退避 */
  maxBackoff?: number
  /** 每次成功後呼叫 */
  onSuccess?: (result: unknown) => void
  /** 每次失敗後呼叫（被 abort 的不算） */
  onError?: (error: unknown) => void
}

export interface UsePollingReturn {
  /** 立刻抓一次（正在抓就回傳同一個 Promise）；成功回傳 true */
  refresh: () => Promise<boolean>
  /** 手動暫停 / 繼續自動更新 */
  pause: () => void
  resume: () => void
  /** 停止一切（卸載時自動呼叫） */
  stop: () => void
  loading: Readonly<Ref<boolean>>
  /** 最後一次成功的時間（epoch 毫秒） */
  lastUpdated: Readonly<Ref<number | null>>
  /** 最後一次的錯誤；成功後清空 */
  error: Readonly<Ref<unknown>>
  /** 連續失敗次數 */
  failures: Readonly<Ref<number>>
  /** 下一次自動更新的時間（epoch 毫秒）；沒排程時 null */
  nextAt: Readonly<Ref<number | null>>
  /** 暫停原因：背景、斷線、手動；沒暫停時 null */
  pausedBy: Readonly<Ref<PollingPauseReason>>
}

function isAbort(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError'
}

/** 失敗 n 次後的下一次間隔 */
export function backoffDelay(interval: number, failures: number, max: number): number {
  if (failures <= 0 || max <= 0) return interval
  return Math.min(max, interval * 2 ** Math.min(failures, 16))
}

export function usePolling(fn: (signal: AbortSignal | undefined) => unknown, options: UsePollingOptions): UsePollingReturn {
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined'
  const pauseHidden = options.pauseWhenHidden !== false
  const pauseOffline = options.pauseWhenOffline !== false
  const maxBackoff = options.maxBackoff ?? 300_000

  const loading = ref(false)
  const lastUpdated = ref<number | null>(null)
  const error = ref<unknown>(null)
  const failures = ref(0)
  const nextAt = ref<number | null>(null)
  const pausedBy = ref<PollingPauseReason>(null)

  let manualPause = false
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null
  let inflight: Promise<boolean> | null = null
  let ctrl: AbortController | null = null

  const interval = () => Math.max(0, Number(toValue(options.interval)) || 0)

  function reason(): PollingPauseReason {
    if (manualPause) return 'manual'
    if (pauseOffline && isBrowser && navigator.onLine === false) return 'offline'
    if (pauseHidden && isBrowser && document.visibilityState === 'hidden') return 'hidden'
    return null
  }

  function clear(): void {
    if (timer) clearTimeout(timer)
    timer = null
    nextAt.value = null
  }

  /** 依目前狀態重新排下一次 */
  function schedule(): void {
    clear()
    pausedBy.value = reason()
    const base = interval()
    if (stopped || base <= 0 || pausedBy.value || loading.value) return
    const due = backoffDelay(base, failures.value, maxBackoff)
    nextAt.value = Date.now() + due
    timer = setTimeout(() => {
      timer = null
      void refresh()
    }, due)
  }

  function refresh(): Promise<boolean> {
    if (stopped) return Promise.resolve(false)
    if (inflight) return inflight
    clear()
    ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
    const signal = ctrl?.signal
    loading.value = true
    inflight = (async () => {
      try {
        // 🔧 fn 直接丟出錯誤（不是回傳失敗的 Promise）時也晚一步才處理：
        //   一開始就抓的那次，呼叫的人還沒拿到這裡回傳的東西，onError 裡讀不到
        const result = await (async () => fn(signal))()
        if (stopped || signal?.aborted) return false
        lastUpdated.value = Date.now()
        error.value = null
        failures.value = 0
        options.onSuccess?.(result)
        return true
      } catch (e) {
        if (stopped || isAbort(e) || signal?.aborted) return false
        error.value = e
        failures.value++
        options.onError?.(e)
        return false
      } finally {
        loading.value = false
        inflight = null
        ctrl = null
        schedule()
      }
    })()
    return inflight
  }

  /** 從暫停恢復：已經超過間隔就馬上抓 */
  function wake(): void {
    pausedBy.value = reason()
    if (pausedBy.value || stopped) return schedule()
    const base = interval()
    const overdue = base > 0 && (lastUpdated.value === null || Date.now() - lastUpdated.value >= base)
    if (overdue && !loading.value) void refresh()
    else schedule()
  }

  function pause(): void {
    manualPause = true
    schedule()
  }
  function resume(): void {
    manualPause = false
    wake()
  }

  const onVisibility = () => wake()
  const onOnline = () => wake()
  const onOffline = () => schedule()

  function stop(): void {
    if (stopped) return
    stopped = true
    clear()
    ctrl?.abort()
    stopWatch()
    if (!isBrowser) return
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('online', onOnline)
    window.removeEventListener('offline', onOffline)
  }

  // 間隔改變：重新排程（從關閉改成開啟時，若已過期馬上抓）
  const stopWatch = watch(interval, (v, old) => {
    if (old <= 0 && v > 0) wake()
    else schedule()
  })

  if (isBrowser) {
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
  }
  if (getCurrentScope()) onScopeDispose(stop)

  if (options.immediate !== false && reason() === null) void refresh()
  else schedule()

  return {
    refresh,
    pause,
    resume,
    stop,
    loading: readonly(loading),
    lastUpdated: readonly(lastUpdated),
    error: readonly(error),
    failures: readonly(failures),
    nextAt: readonly(nextAt),
    pausedBy: readonly(pausedBy),
  }
}

export default usePolling
