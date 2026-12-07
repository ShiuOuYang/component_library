/**
 * useEventSource — 伺服器推播（Server-Sent Events）
 *
 * 適合「伺服器單向一直推」的情境：長時間作業的進度、報表產生狀態、通知、AI 逐字輸出。
 * 不需要從瀏覽器送訊息時，比 WebSocket 簡單（一般 HTTP、可以走既有的認證 Cookie 與反向代理）。
 *
 * 比直接 new EventSource 多做的事：
 * - 斷線用指數退避重連（1、2、4… 秒，上限 maxDelay），連上後歸零；伺服器回錯誤狀態碼時
 *   瀏覽器會直接放棄，這裡會繼續重試（retries 次）
 * - 重連時帶上最後收到的事件 id（lastEventIdParam 指定的網址參數），伺服器可以從那裡補送
 *   （瀏覽器自己的重連會帶 Last-Event-ID 標頭，但重新 new EventSource 時不會）
 * - 具名事件：events 列出要聽的事件名稱，或用 on(name, handler) 隨時加；重連後自動重新掛上
 * - json：data 自動 JSON.parse（失敗時給原字串）
 * - 斷網時暫停、恢復連線馬上連；closeWhenHidden 時分頁在背景太久先斷線，回前景再連
 * - url 可以是 ref：改變時換連線；null 表示不連
 * - 元件卸載（scope 結束）時關閉
 *
 * ```ts
 * const sse = useEventSource(() => `/api/jobs/${jobId.value}/events`, {
 *   json: true,
 *   events: ['progress', 'done'],
 *   onEvent: (name, data) => {
 *     if (name === 'progress') percent.value = data.percent
 *     if (name === 'done') sse.close()
 *   },
 * })
 * // sse.status：connecting / open / reconnecting / paused / closed
 * ```
 */
import { getCurrentScope, onScopeDispose, readonly, ref, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { backoffDelay } from './usePolling'

export type EventSourceStatus = 'connecting' | 'open' | 'reconnecting' | 'paused' | 'closed'
export type EventSourcePauseReason = 'offline' | 'hidden' | null

export interface EventSourceReconnectOptions {
  /** 最多重連幾次（連上後歸零），預設不限 */
  retries?: number
  /** 第一次重連的延遲（毫秒），之後每次加倍，預設 1000 */
  delay?: number
  /** 延遲上限（毫秒），預設 30 秒 */
  maxDelay?: number
}

/** 最小的 EventSource 介面（方便測試或換成支援自訂標頭的實作） */
export interface EventSourceLike {
  readonly readyState: number
  onopen: ((this: EventSourceLike, ev: Event) => unknown) | null
  onmessage: ((this: EventSourceLike, ev: MessageEvent) => unknown) | null
  onerror: ((this: EventSourceLike, ev: Event) => unknown) | null
  addEventListener(type: string, listener: (ev: MessageEvent) => void): void
  removeEventListener(type: string, listener: (ev: MessageEvent) => void): void
  close(): void
}

export interface UseEventSourceOptions<T = unknown> {
  /** 建立時馬上連線，預設 true */
  immediate?: boolean
  /** 跨網域時帶 Cookie */
  withCredentials?: boolean
  /** 要聽的具名事件（`event: progress`）；預設只有沒有名字的 message */
  events?: readonly string[]
  /** data 自動 JSON.parse（失敗時給原字串），預設 false */
  json?: boolean
  /** 自動重連，預設 true */
  reconnect?: boolean | EventSourceReconnectOptions
  /** 重連時把最後的事件 id 放在這個網址參數，例如 'lastEventId'；預設不帶 */
  lastEventIdParam?: string
  /** 斷網時暫停、恢復連線馬上重連，預設 true */
  pauseWhenOffline?: boolean
  /** 分頁在背景超過這麼久（毫秒）就斷線，回前景再連；0 = 不斷，預設 0 */
  closeWhenHidden?: number
  /** 自訂 EventSource 類別（測試、模擬資料、或可帶認證標頭的實作） */
  EventSource?: new (url: string, init?: { withCredentials?: boolean }) => EventSourceLike
  onOpen?: () => void
  /** 沒有名字的 message 事件 */
  onMessage?: (data: T, event: MessageEvent) => void
  /** 所有事件（包括具名事件），name 為事件名稱（沒有名字的是 'message'） */
  onEvent?: (name: string, data: T, event: MessageEvent) => void
  onError?: (event: Event) => void
}

export interface UseEventSourceReturn<T = unknown> {
  status: Readonly<Ref<EventSourceStatus>>
  /** 最後一筆資料（json 時是解析後的值） */
  data: Readonly<Ref<T | null>>
  /** 最後一筆資料的事件名稱 */
  event: Readonly<Ref<string | null>>
  /** 最後收到的事件 id */
  lastEventId: Readonly<Ref<string>>
  /** 最後一次錯誤事件；連上後清空 */
  error: Readonly<Ref<Event | null>>
  /** 這一輪已經重連幾次（連上後歸零） */
  retries: Readonly<Ref<number>>
  /** 下一次重連的時間（epoch 毫秒）；沒排程時 null */
  nextRetryAt: Readonly<Ref<number | null>>
  pausedBy: Readonly<Ref<EventSourcePauseReason>>
  /** 聽某個具名事件；回傳取消函式 */
  on: (name: string, handler: (data: T, event: MessageEvent) => void) => () => void
  open: () => void
  /** 關閉，不再自動重連 */
  close: () => void
  /** 立刻重新連線 */
  reconnect: () => void
}

const CLOSED = 2

export function useEventSource<T = unknown>(
  url: MaybeRefOrGetter<string | URL | null | undefined>,
  options: UseEventSourceOptions<T> = {},
): UseEventSourceReturn<T> {
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined'
  const Impl = options.EventSource ?? (typeof EventSource !== 'undefined' ? (EventSource as unknown as UseEventSourceOptions['EventSource']) : null)
  const rc: Required<EventSourceReconnectOptions> | null =
    options.reconnect === false
      ? null
      : { retries: Infinity, delay: 1000, maxDelay: 30_000, ...(typeof options.reconnect === 'object' ? options.reconnect : {}) }
  const pauseOffline = options.pauseWhenOffline !== false
  const hiddenDelay = Math.max(0, options.closeWhenHidden ?? 0)

  const status = ref<EventSourceStatus>('closed')
  const data = shallowRef<T | null>(null)
  const event = ref<string | null>(null)
  const lastEventId = ref('')
  const error = shallowRef<Event | null>(null)
  const retries = ref(0)
  const nextRetryAt = ref<number | null>(null)
  const pausedBy = ref<EventSourcePauseReason>(null)

  let wanted = false
  let generation = 0
  let source: EventSourceLike | null = null
  /** 目前 source 上掛的具名事件 listener（換連線時拆掉） */
  let attached: [string, (ev: MessageEvent) => void][] = []
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let hiddenTimer: ReturnType<typeof setTimeout> | null = null
  const handlers = new Map<string, Set<(data: T, event: MessageEvent) => void>>()
  for (const name of options.events ?? []) if (name && name !== 'message') handlers.set(name, new Set())

  const clear = (t: ReturnType<typeof setTimeout> | null) => t !== null && clearTimeout(t)
  function cancelRetry(): void {
    clear(retryTimer)
    retryTimer = null
    nextRetryAt.value = null
  }

  function drop(): void {
    const s = source
    generation++
    source = null
    if (!s) return
    s.onopen = s.onmessage = s.onerror = null
    for (const [name, fn] of attached) s.removeEventListener(name, fn)
    attached = []
    s.close()
  }

  function currentPause(): EventSourcePauseReason {
    if (!isBrowser) return null
    if (pauseOffline && navigator.onLine === false) return 'offline'
    if (hiddenDelay > 0 && document.visibilityState === 'hidden' && pausedBy.value === 'hidden') return 'hidden'
    return null
  }

  function targetUrl(): string | null {
    const raw = toValue(url)
    if (!raw) return null
    const s = String(raw)
    if (!options.lastEventIdParam || !lastEventId.value) return s
    const [base, hash = ''] = s.split('#')
    const sep = base.includes('?') ? '&' : '?'
    return `${base}${sep}${encodeURIComponent(options.lastEventIdParam)}=${encodeURIComponent(lastEventId.value)}${hash ? `#${hash}` : ''}`
  }

  function parse(raw: unknown): T {
    if (options.json && typeof raw === 'string') {
      try {
        return JSON.parse(raw) as T
      } catch {
        return raw as T
      }
    }
    return raw as T
  }

  function deliver(name: string, ev: MessageEvent): void {
    const value = parse(ev.data)
    if (ev.lastEventId) lastEventId.value = ev.lastEventId
    data.value = value
    event.value = name
    if (name === 'message') options.onMessage?.(value, ev)
    options.onEvent?.(name, value, ev)
    handlers.get(name)?.forEach((fn) => fn(value, ev))
  }

  function attach(s: EventSourceLike, gen: number, name: string): void {
    const fn = (ev: MessageEvent) => {
      if (gen === generation) deliver(name, ev)
    }
    s.addEventListener(name, fn)
    attached.push([name, fn])
  }

  function connect(): void {
    cancelRetry()
    const target = targetUrl()
    if (!wanted || !target || !Impl) {
      if (!target || !Impl) status.value = 'closed'
      return
    }
    const pause = currentPause()
    if (pause) {
      pausedBy.value = pause
      status.value = 'paused'
      return
    }
    pausedBy.value = null
    drop()
    const gen = generation
    let s: EventSourceLike
    try {
      s = new Impl(target, { withCredentials: !!options.withCredentials })
    } catch (e) {
      error.value = e instanceof Event ? e : new Event('error')
      scheduleReconnect()
      return
    }
    source = s
    status.value = retries.value > 0 ? 'reconnecting' : 'connecting'
    s.onopen = () => {
      if (gen !== generation) return
      status.value = 'open'
      retries.value = 0
      error.value = null
      options.onOpen?.()
    }
    s.onmessage = (ev: MessageEvent) => {
      if (gen === generation) deliver('message', ev)
    }
    s.onerror = (ev: Event) => {
      if (gen !== generation) return
      error.value = ev
      options.onError?.(ev)
      // 不交給瀏覽器自己重連（沒有退避、狀態碼錯誤時還會直接放棄）：關掉自己排程
      drop()
      if (wanted) scheduleReconnect()
      else status.value = 'closed'
    }
    for (const name of handlers.keys()) attach(s, gen, name)
    // 有些實作在建構時就已經是 CLOSED（例如網址不合法）
    if (s.readyState === CLOSED) s.onerror?.call(s, new Event('error'))
  }

  function scheduleReconnect(): void {
    cancelRetry()
    const pause = currentPause()
    if (pause) {
      pausedBy.value = pause
      status.value = 'paused'
      return
    }
    if (!rc || !wanted || retries.value >= rc.retries) {
      wanted = false
      status.value = 'closed'
      return
    }
    const wait = backoffDelay(rc.delay, retries.value, rc.maxDelay)
    retries.value++
    status.value = 'reconnecting'
    nextRetryAt.value = Date.now() + wait
    retryTimer = setTimeout(() => {
      retryTimer = null
      connect()
    }, wait)
  }

  function open(): void {
    wanted = true
    if (source || retryTimer !== null) return
    retries.value = 0
    connect()
  }

  function close(): void {
    wanted = false
    cancelRetry()
    clear(hiddenTimer)
    hiddenTimer = null
    drop()
    pausedBy.value = null
    status.value = 'closed'
  }

  function reconnect(): void {
    wanted = true
    retries.value = 0
    drop()
    connect()
  }

  function on(name: string, handler: (data: T, event: MessageEvent) => void): () => void {
    const key = name || 'message'
    let set = handlers.get(key)
    if (!set) {
      set = new Set()
      handlers.set(key, set)
      // 已經連著：馬上掛上（message 由 onmessage 處理，不用掛）
      if (source && key !== 'message') attach(source, generation, key)
    }
    set.add(handler)
    return () => {
      set.delete(handler)
    }
  }

  // ---- 斷網 / 背景 ----
  function onOnline(): void {
    if (!wanted || pausedBy.value !== 'offline') return
    retries.value = 0
    connect()
  }
  function onOffline(): void {
    if (!wanted || !pauseOffline) return
    cancelRetry()
    drop()
    pausedBy.value = 'offline'
    status.value = 'paused'
  }
  function onVisibility(): void {
    if (!wanted) return
    if (document.visibilityState === 'hidden') {
      if (hiddenDelay <= 0) return
      clear(hiddenTimer)
      hiddenTimer = setTimeout(() => {
        hiddenTimer = null
        if (!wanted || document.visibilityState !== 'hidden') return
        cancelRetry()
        drop()
        pausedBy.value = 'hidden'
        status.value = 'paused'
      }, hiddenDelay)
    } else {
      clear(hiddenTimer)
      hiddenTimer = null
      if (pausedBy.value === 'hidden') {
        pausedBy.value = null
        retries.value = 0
        connect()
      } else if (retryTimer !== null) {
        connect()
      }
    }
  }

  if (isBrowser) {
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisibility)
  }

  watch(
    () => String(toValue(url) ?? ''),
    (now, before) => {
      if (now === before) return
      // 換了資料來源，舊的事件 id 不適用（關閉中也要清，之後 open() 才不會帶錯）
      lastEventId.value = ''
      if (!wanted) return
      retries.value = 0
      drop()
      connect()
    },
    // 同步：url 改完馬上 open() 時已經是乾淨的狀態
    { flush: 'sync' },
  )

  function dispose(): void {
    close()
    if (isBrowser) {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }
  if (getCurrentScope()) onScopeDispose(dispose)

  if (options.immediate !== false) open()

  return {
    status: readonly(status),
    data: data as Readonly<Ref<T | null>>,
    event: readonly(event),
    lastEventId: readonly(lastEventId),
    error: error as Readonly<Ref<Event | null>>,
    retries: readonly(retries),
    nextRetryAt: readonly(nextRetryAt),
    pausedBy: readonly(pausedBy),
    on,
    open,
    close,
    reconnect,
  }
}

export default useEventSource
