/**
 * useOnline — 網路連線狀態
 *
 * 瀏覽器的 navigator.onLine 只在「完全沒網路」時可靠：顯示 false 時一定斷線，
 * 顯示 true 卻可能連得上 Wi-Fi 但出不去（公司防火牆、飯店登入頁、伺服器掛了）。
 * 給 pingUrl 時會實際打一次健康檢查確認：
 * - online / offline 事件、分頁切回前景時立刻檢查
 * - 之後每 interval 毫秒檢查一次（分頁在背景時暫停）
 * - 回應 2xx 才算連得上；逾時（timeout）、網路錯誤、非 2xx 都算斷線
 * pingUrl 請用同源的輕量端點（例如 /api/health），跨網域需要 CORS。
 *
 * 用法：
 * ```ts
 * const { online, check } = useOnline({ pingUrl: '/api/health' })
 * watch(online, (ok) => ok && flushPendingQueue())
 * ```
 */
import { getCurrentScope, onScopeDispose, readonly, ref, type Ref } from 'vue'

export interface UseOnlineOptions {
  /** 健康檢查網址；不給就只看 navigator.onLine 與 online / offline 事件 */
  pingUrl?: string
  /** 健康檢查間隔（毫秒，預設 30 秒；0 只在事件與手動 check 時檢查） */
  interval?: number
  /** 單次健康檢查逾時（毫秒，預設 5 秒） */
  timeout?: number
  /** 健康檢查的 HTTP 方法（預設 HEAD） */
  method?: 'HEAD' | 'GET'
}

export interface UseOnlineReturn {
  /** 是否連得上 */
  online: Readonly<Ref<boolean>>
  /** 正在做健康檢查 */
  checking: Readonly<Ref<boolean>>
  /** 最後一次狀態改變的時間（epoch 毫秒） */
  since: Readonly<Ref<number>>
  /** 立刻檢查一次；回傳是否連得上 */
  check: () => Promise<boolean>
  /** 停止所有監聽與輪詢 */
  stop: () => void
}

export function useOnline(options: UseOnlineOptions = {}): UseOnlineReturn {
  const isBrowser = typeof window !== 'undefined' && typeof navigator !== 'undefined'
  const interval = options.interval ?? 30_000
  const timeout = options.timeout ?? 5_000

  const online = ref(isBrowser ? navigator.onLine !== false : true)
  const checking = ref(false)
  const since = ref(Date.now())
  let stopped = false
  let timer: ReturnType<typeof setInterval> | null = null
  /** 只採用最新一次檢查的結果（舊的慢回應不能蓋掉新的） */
  let seq = 0

  function set(value: boolean): void {
    if (online.value === value) return
    online.value = value
    since.value = Date.now()
  }

  async function ping(url: string): Promise<boolean> {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
    const abort = setTimeout(() => ctrl?.abort(), timeout)
    try {
      const res = await fetch(url, { method: options.method ?? 'HEAD', cache: 'no-store', signal: ctrl?.signal })
      return res.ok
    } catch {
      return false
    } finally {
      clearTimeout(abort)
    }
  }

  async function check(): Promise<boolean> {
    if (!isBrowser || stopped) return online.value
    // 瀏覽器說沒網路就一定沒有，不必再打
    if (navigator.onLine === false) {
      seq++
      checking.value = false
      set(false)
      return false
    }
    if (!options.pingUrl || typeof fetch === 'undefined') {
      set(true)
      return true
    }
    const id = ++seq
    checking.value = true
    const ok = await ping(options.pingUrl)
    if (id !== seq || stopped) return online.value
    checking.value = false
    set(ok)
    return ok
  }

  const onOffline = () => {
    seq++
    checking.value = false
    set(false)
  }
  const onOnline = () => void check()
  const onVisibility = () => {
    if (document.visibilityState === 'visible') void check()
    syncTimer()
  }

  function syncTimer(): void {
    const want = !!options.pingUrl && interval > 0 && !stopped && document.visibilityState !== 'hidden'
    if (want && !timer) timer = setInterval(() => void check(), interval)
    else if (!want && timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function stop(): void {
    if (stopped) return
    stopped = true
    seq++
    if (!isBrowser) return
    window.removeEventListener('online', onOnline)
    window.removeEventListener('offline', onOffline)
    document.removeEventListener('visibilitychange', onVisibility)
    if (timer) clearInterval(timer)
    timer = null
  }

  if (isBrowser) {
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisibility)
    syncTimer()
    if (options.pingUrl) void check()
  }
  if (getCurrentScope()) onScopeDispose(stop)

  return { online: readonly(online), checking: readonly(checking), since: readonly(since), check, stop }
}
