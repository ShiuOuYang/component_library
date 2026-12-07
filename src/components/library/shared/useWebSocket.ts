/**
 * useWebSocket — 即時連線（設備狀態、警報推播、看板即時數字）
 *
 * 比直接 new WebSocket 多做的事：
 * - 斷線自動重連：間隔 1 秒、2 秒、4 秒…（最多 maxDelay），連上後歸零；手動 close() 不重連
 * - 心跳：定時送 ping，pongTimeout 內沒收到任何訊息就當作斷線重連
 *   （網路默默斷掉時瀏覽器常常要很久才發 close，畫面會一直停在舊資料）
 * - 斷網時暫停、恢復連線馬上重連；closeWhenHidden 時分頁在背景太久先斷線，切回來再連
 * - 斷線期間 send 的訊息先暫存，連上後依序送出
 * - url 可以是 ref：改變時換連線；null 表示不連
 * - 元件卸載（scope 結束）時關閉連線、清掉計時器
 *
 * ```ts
 * const ws = useWebSocket(() => `wss://mes.example.com/machines/${line.value}`, {
 *   json: true,
 *   heartbeat: { interval: 20_000 },
 *   onMessage: (msg) => applyUpdate(msg),
 * })
 * ws.send({ type: 'subscribe', machine: 'SMT-01' }) // 物件自動 JSON.stringify
 * // ws.status：connecting / open / reconnecting / paused / closed
 * ```
 */
import { getCurrentScope, onScopeDispose, readonly, ref, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { backoffDelay } from './usePolling'

export type WebSocketStatus = 'connecting' | 'open' | 'reconnecting' | 'paused' | 'closed'
export type WebSocketPauseReason = 'offline' | 'hidden' | null
export type WebSocketData = Parameters<WebSocket['send']>[0]

export interface WebSocketReconnectOptions {
  /** 最多重連幾次（連上後歸零），預設不限 */
  retries?: number
  /** 第一次重連的延遲（毫秒），之後每次加倍，預設 1000 */
  delay?: number
  /** 延遲上限（毫秒），預設 30 秒 */
  maxDelay?: number
}

export interface WebSocketHeartbeatOptions {
  /** 送出的內容，預設 'ping' */
  message?: string | (() => WebSocketData)
  /** 多久送一次（毫秒），預設 30 秒 */
  interval?: number
  /** 送出後多久沒收到任何訊息就重連（毫秒），預設 10 秒 */
  pongTimeout?: number
  /** 伺服器的回應內容；收到時不當成一般訊息（不更新 data、不呼叫 onMessage），預設 'pong' */
  pong?: string | ((data: unknown) => boolean)
}

export interface UseWebSocketOptions<T = unknown> {
  /** 建立時馬上連線，預設 true */
  immediate?: boolean
  protocols?: string | string[]
  /** 自動重連，預設 true */
  reconnect?: boolean | WebSocketReconnectOptions
  /** 心跳，預設關閉 */
  heartbeat?: boolean | WebSocketHeartbeatOptions
  /** 收到的文字訊息自動 JSON.parse（解析失敗時給原字串），預設 false */
  json?: boolean
  /** 斷網時暫停、恢復連線馬上重連，預設 true */
  pauseWhenOffline?: boolean
  /** 分頁在背景超過這麼久（毫秒）就斷線，回前景再連；0 = 不斷，預設 0 */
  closeWhenHidden?: number
  /** 斷線期間 send 的訊息暫存，連上後送出（最多 100 筆，超過丟掉最舊的），預設 true */
  buffer?: boolean
  /** 自訂 WebSocket 類別（測試、模擬資料、或包了認證的實作） */
  WebSocket?: new (url: string | URL, protocols?: string | string[]) => WebSocket
  onOpen?: (ws: WebSocket) => void
  onMessage?: (data: T, event: MessageEvent) => void
  onClose?: (event: CloseEvent) => void
  onError?: (event: Event) => void
}

export interface UseWebSocketReturn<T = unknown> {
  status: Readonly<Ref<WebSocketStatus>>
  /** 最後一則訊息（json 時是解析後的值） */
  data: Readonly<Ref<T | null>>
  /** 最後一次錯誤事件；連上後清空 */
  error: Readonly<Ref<Event | null>>
  /** 這一輪已經重連幾次（連上後歸零） */
  retries: Readonly<Ref<number>>
  /** 下一次重連的時間（epoch 毫秒）；沒排程時 null */
  nextRetryAt: Readonly<Ref<number | null>>
  /** 暫停原因：斷網、在背景；沒暫停時 null */
  pausedBy: Readonly<Ref<WebSocketPauseReason>>
  /** 目前的 WebSocket */
  ws: Readonly<Ref<WebSocket | null>>
  /** 送出；物件會 JSON.stringify。已連線送出回傳 true，暫存或丟掉回傳 false */
  send: (data: WebSocketData | object) => boolean
  /** 連線（已連上或連線中時不動作） */
  open: () => void
  /** 關閉，不再自動重連 */
  close: (code?: number, reason?: string) => void
  /** 立刻重新連線（例如「重新連線」按鈕） */
  reconnect: () => void
}

const OPEN = 1
const BUFFER_LIMIT = 100

export function useWebSocket<T = unknown>(
  url: MaybeRefOrGetter<string | URL | null | undefined>,
  options: UseWebSocketOptions<T> = {},
): UseWebSocketReturn<T> {
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined'
  const Impl = options.WebSocket ?? (typeof WebSocket !== 'undefined' ? WebSocket : null)
  const rc: Required<WebSocketReconnectOptions> | null =
    options.reconnect === false
      ? null
      : { retries: Infinity, delay: 1000, maxDelay: 30_000, ...(typeof options.reconnect === 'object' ? options.reconnect : {}) }
  const hb: { message: string | (() => WebSocketData); interval: number; pongTimeout: number; pong: string | ((data: unknown) => boolean) } | null = options.heartbeat
    ? { message: 'ping', interval: 30_000, pongTimeout: 10_000, pong: 'pong', ...(typeof options.heartbeat === 'object' ? options.heartbeat : {}) }
    : null
  const pauseOffline = options.pauseWhenOffline !== false
  const hiddenDelay = Math.max(0, options.closeWhenHidden ?? 0)
  const useBuffer = options.buffer !== false

  const status = ref<WebSocketStatus>('closed')
  const data = shallowRef<T | null>(null)
  const error = shallowRef<Event | null>(null)
  const retries = ref(0)
  const nextRetryAt = ref<number | null>(null)
  const pausedBy = ref<WebSocketPauseReason>(null)
  const ws = shallowRef<WebSocket | null>(null)

  /** 使用者想要連線（open / immediate）；close() 後為 false */
  let wanted = false
  /** 每換一個 socket 加一；舊 socket 晚到的事件比對不上就忽略 */
  let generation = 0
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let pingTimer: ReturnType<typeof setInterval> | null = null
  let pongTimer: ReturnType<typeof setTimeout> | null = null
  let hiddenTimer: ReturnType<typeof setTimeout> | null = null
  const queue: (WebSocketData | object)[] = []

  const clear = (t: ReturnType<typeof setTimeout> | null) => t !== null && clearTimeout(t)
  function stopHeartbeat(): void {
    if (pingTimer !== null) clearInterval(pingTimer)
    clear(pongTimer)
    pingTimer = pongTimer = null
  }
  function cancelRetry(): void {
    clear(retryTimer)
    retryTimer = null
    nextRetryAt.value = null
  }

  /** 丟掉目前的 socket（不等關閉握手），之後它的事件都忽略 */
  function drop(code = 1000, reason?: string): void {
    stopHeartbeat()
    const sock = ws.value
    generation++
    ws.value = null
    if (sock) {
      sock.onopen = sock.onmessage = sock.onerror = sock.onclose = null
      try {
        sock.close(code, reason)
      } catch {
        // 還在 CONNECTING 時有些實作會丟錯，丟掉就好
      }
    }
  }

  function currentPause(): WebSocketPauseReason {
    if (!isBrowser) return null
    if (pauseOffline && navigator.onLine === false) return 'offline'
    if (hiddenDelay > 0 && document.visibilityState === 'hidden' && pausedBy.value === 'hidden') return 'hidden'
    return null
  }

  function rawSend(sock: WebSocket, payload: WebSocketData | object): void {
    const isBinary =
      typeof payload === 'string' ||
      payload instanceof ArrayBuffer ||
      ArrayBuffer.isView(payload) ||
      (typeof Blob !== 'undefined' && payload instanceof Blob)
    sock.send(isBinary ? (payload as WebSocketData) : JSON.stringify(payload))
  }

  function connect(): void {
    cancelRetry()
    const target = toValue(url)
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
    let sock: WebSocket
    try {
      sock = new Impl(target, options.protocols)
    } catch (e) {
      // 網址格式錯誤之類：當成一次失敗
      error.value = e instanceof Event ? e : new Event('error')
      scheduleReconnect()
      return
    }
    ws.value = sock
    status.value = retries.value > 0 ? 'reconnecting' : 'connecting'

    sock.onopen = () => {
      if (gen !== generation) return
      status.value = 'open'
      retries.value = 0
      error.value = null
      while (queue.length && sock.readyState === OPEN) rawSend(sock, queue.shift()!)
      startHeartbeat(sock, gen)
      options.onOpen?.(sock)
    }
    sock.onmessage = (event: MessageEvent) => {
      if (gen !== generation) return
      clear(pongTimer)
      pongTimer = null
      const raw = event.data
      if (hb && (typeof hb.pong === 'function' ? hb.pong(raw) : raw === hb.pong)) return
      let value: unknown = raw
      if (options.json && typeof raw === 'string') {
        try {
          value = JSON.parse(raw)
        } catch {
          value = raw
        }
      }
      data.value = value as T
      options.onMessage?.(value as T, event)
    }
    sock.onerror = (event: Event) => {
      if (gen !== generation) return
      error.value = event
      options.onError?.(event)
    }
    sock.onclose = (event: CloseEvent) => {
      if (gen !== generation) return
      stopHeartbeat()
      ws.value = null
      generation++
      options.onClose?.(event)
      if (wanted) scheduleReconnect()
      else status.value = 'closed'
    }
  }

  function startHeartbeat(sock: WebSocket, gen: number): void {
    if (!hb || hb.interval <= 0) return
    pingTimer = setInterval(() => {
      if (gen !== generation || sock.readyState !== OPEN) return
      rawSend(sock, typeof hb.message === 'function' ? hb.message() : hb.message)
      if (hb.pongTimeout > 0 && pongTimer === null) {
        pongTimer = setTimeout(() => {
          pongTimer = null
          if (gen !== generation) return
          // 等不到回應：不等關閉握手，直接換新的連線
          drop(4000, 'heartbeat timeout')
          scheduleReconnect()
        }, hb.pongTimeout)
      }
    }, hb.interval)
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
      queue.length = 0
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
    if (ws.value || retryTimer !== null) return
    retries.value = 0
    connect()
  }

  function close(code = 1000, reason?: string): void {
    wanted = false
    cancelRetry()
    clear(hiddenTimer)
    hiddenTimer = null
    queue.length = 0
    drop(code, reason)
    pausedBy.value = null
    status.value = 'closed'
  }

  function reconnect(): void {
    wanted = true
    retries.value = 0
    drop()
    connect()
  }

  function send(payload: WebSocketData | object): boolean {
    const sock = ws.value
    if (sock && sock.readyState === OPEN) {
      rawSend(sock, payload)
      return true
    }
    if (useBuffer && wanted) {
      queue.push(payload)
      if (queue.length > BUFFER_LIMIT) queue.shift()
    }
    return false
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
        drop(1000, 'hidden')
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
        // 回到前景時不必再等退避的倒數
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
      if (now === before || !wanted) return
      retries.value = 0
      queue.length = 0
      drop()
      connect()
    },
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
    // shallowRef 直接給：readonly() 會把訊息物件與 WebSocket 包成 proxy（ws.send 會 Illegal invocation）
    data: data as Readonly<Ref<T | null>>,
    error: error as Readonly<Ref<Event | null>>,
    retries: readonly(retries),
    nextRetryAt: readonly(nextRetryAt),
    pausedBy: readonly(pausedBy),
    ws: ws as Readonly<Ref<WebSocket | null>>,
    send,
    open,
    close,
    reconnect,
  }
}

export default useWebSocket
