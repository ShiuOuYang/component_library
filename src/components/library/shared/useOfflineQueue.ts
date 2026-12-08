import { computed, getCurrentScope, onScopeDispose, ref, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import { readStoredJSON, writeStoredJSON } from './safeStorage'

/**
 * useOfflineQueue — 離線佇列：斷線時先存起來，連上後依序送出
 *
 * 現場的平板、掃描站常常走到收訊不好的角落：報工、掃描、點檢結果送不出去時不能讓作業員重打一次。
 * enqueue() 把要送的資料放進佇列，連線時由 send() 依序送出：
 *
 * - storageKey：存在 localStorage，重新整理、關掉分頁、當機後都還在（payload 必須能 JSON 序列化）
 * - 依序送出（ordered，預設）：前一筆暫時失敗時後面的先等，不會亂序；永久失敗的移到「失敗」區，不擋後面
 * - 暫時失敗（網路錯誤、5xx、逾時）自動重試，間隔倍增（retryDelay → maxRetryDelay），超過 maxAttempts 才算失敗
 * - 永久失敗（預設是 4xx，408 / 425 / 429 除外）不重試，留給使用者看原因、重試或移除
 * - 多個分頁共用同一個 storageKey 時，用 Web Locks 確保只有一個分頁在送；其他分頁的清單即時同步
 * - 同一個 key 的資料還沒送出時，新的取代舊的（例如同一台設備的狀態只要送最新的）
 *
 * 每一筆有唯一的 id：請把它當成 Idempotency-Key 送給後端 —— 送出後還沒收到回應就斷線、
 * 或分頁當機時，下次會再送一次，後端要能認出重複的請求。
 */

export type OfflineQueueStatus = 'pending' | 'sending' | 'failed'

export interface OfflineQueueItem<T = unknown> {
  /** 唯一 id（建議當成 Idempotency-Key） */
  id: string
  payload: T
  /** 顯示用的名稱（「報工 WO-0917 × 20」） */
  label?: string
  /** 去重用的 key：還沒送出的同 key 資料會被新的取代 */
  key?: string
  /** 加入時間（epoch ms） */
  createdAt: number
  /** 已嘗試次數 */
  attempts: number
  status: OfflineQueueStatus
  /** 最早可以再送的時間（epoch ms）；0 表示馬上可以送 */
  nextAttemptAt: number
  /** 最近一次失敗的原因 */
  error?: string
}

export interface OfflineQueueEnqueueOptions {
  label?: string
  key?: string
}

export interface UseOfflineQueueOptions<T> {
  /** 實際送出；丟錯（或回傳 rejected promise）代表失敗 */
  send: (payload: T, item: Readonly<OfflineQueueItem<T>>) => unknown
  /** 存在 localStorage 的 key；不給時只存在記憶體 */
  storageKey?: string
  /** 是否連線；預設看 navigator.onLine 與 online / offline 事件（可傳 useOnline().online） */
  online?: MaybeRefOrGetter<boolean>
  /** 最多嘗試幾次（含第一次），預設 8 */
  maxAttempts?: number
  /** 第一次重試的間隔（ms），之後倍增，預設 2000 */
  retryDelay?: number
  /** 重試間隔上限（ms），預設 60000 */
  maxRetryDelay?: number
  /** 是否為不必重試的錯誤；預設：status 為 4xx（408 / 425 / 429 除外） */
  isPermanentError?: (error: unknown) => boolean
  /** 依序送出：前一筆暫時失敗時後面的先等。預設 true */
  ordered?: boolean
  /** 加入、恢復連線時自動送出，預設 true */
  autoFlush?: boolean
  /** 送出成功 */
  onSent?: (item: Readonly<OfflineQueueItem<T>>, result: unknown) => void
  /** 變成失敗（永久錯誤或用完重試次數） */
  onFailed?: (item: Readonly<OfflineQueueItem<T>>, error: unknown) => void
}

export interface UseOfflineQueueReturn<T = unknown> {
  /** 佇列內容（依加入順序） */
  items: Readonly<Ref<readonly OfflineQueueItem<T>[]>>
  /** 待送出（含送出中） */
  pendingCount: ComputedRef<number>
  failedCount: ComputedRef<number>
  /** 正在送 */
  flushing: Readonly<Ref<boolean>>
  online: ComputedRef<boolean>
  /** 加入佇列，回傳 id */
  enqueue: (payload: T, options?: OfflineQueueEnqueueOptions) => string
  /** 立刻嘗試送出（離線時不做事）；等待中的重試也會提前 */
  flush: () => Promise<void>
  /** 把失敗（不給 id 時是全部失敗與等待重試中的）改回待送出並送出 */
  retry: (id?: string) => Promise<void>
  remove: (id: string) => void
  clearFailed: () => void
  clear: () => void
  /** 停止監聽與計時器（scope 結束時自動呼叫） */
  stop: () => void
}

/** 預設的永久錯誤判斷：有 status（或 response.status）且為 4xx，408 / 425 / 429 除外 */
export function isClientError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const e = error as { status?: unknown; response?: { status?: unknown } }
  const status = typeof e.status === 'number' ? e.status : typeof e.response?.status === 'number' ? e.response.status : NaN
  return status >= 400 && status < 500 && status !== 408 && status !== 425 && status !== 429
}

/** 第 attempts 次失敗後要等多久 */
export function offlineRetryDelay(attempts: number, base = 2000, max = 60_000): number {
  return Math.min(max, base * 2 ** Math.max(0, attempts - 1))
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message || error.name
  if (typeof error === 'string') return error
  if (error && typeof error === 'object') {
    const e = error as { message?: unknown; status?: unknown; statusText?: unknown }
    if (typeof e.message === 'string' && e.message) return e.message
    if (typeof e.status === 'number') return `HTTP ${e.status}${typeof e.statusText === 'string' && e.statusText ? ` ${e.statusText}` : ''}`
  }
  return String(error)
}

function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch {
    /* 非安全環境（http）沒有 randomUUID */
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`
}

function isItem(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<OfflineQueueItem>
  return typeof v.id === 'string' && typeof v.createdAt === 'number' && typeof v.status === 'string'
}

interface LockManagerLike {
  request: (name: string, options: { ifAvailable: boolean }, cb: (lock: unknown) => Promise<void>) => Promise<void>
}

export function useOfflineQueue<T = unknown>(options: UseOfflineQueueOptions<T>): UseOfflineQueueReturn<T> {
  const hasWindow = typeof window !== 'undefined'
  const storageKey = options.storageKey
  const maxAttempts = Math.max(1, options.maxAttempts ?? 8)
  const baseDelay = options.retryDelay ?? 2000
  const maxDelay = options.maxRetryDelay ?? 60_000
  const isPermanent = options.isPermanentError ?? isClientError
  const ordered = options.ordered ?? true
  const autoFlush = options.autoFlush ?? true

  // ---------------------------------------------------------------- 狀態與儲存
  function load(): OfflineQueueItem<T>[] {
    if (!storageKey) return []
    const raw = readStoredJSON<unknown[]>(storageKey, [], Array.isArray)
    return raw.filter(isItem) as OfflineQueueItem<T>[]
  }

  /** 這個分頁正在送的那一筆（其他分頁寫回來的 sending 不算我們的） */
  let sendingId: string | null = null
  const items = shallowRef<OfflineQueueItem<T>[]>(load())
  const locks = hasWindow && storageKey ? (navigator as Navigator & { locks?: LockManagerLike }).locks : undefined

  /** 上次送到一半就關掉（當機）的，當成還沒送 */
  function reviveStale(): void {
    if (items.value.some((it) => it.status === 'sending' && it.id !== sendingId)) {
      mutate((list) => list.map((it) => (it.status === 'sending' && it.id !== sendingId ? { ...it, status: 'pending' as const } : it)))
    }
  }

  function persist(): void {
    if (storageKey) writeStoredJSON(storageKey, items.value)
  }
  /** 讀取 → 修改 → 寫回（多分頁時以儲存區為準） */
  function mutate(fn: (list: OfflineQueueItem<T>[]) => OfflineQueueItem<T>[]): void {
    if (storageKey) items.value = load()
    items.value = fn(items.value.slice())
    persist()
  }
  function patch(id: string, change: Partial<OfflineQueueItem<T>>): OfflineQueueItem<T> | undefined {
    let updated: OfflineQueueItem<T> | undefined
    mutate((list) =>
      list.map((it) => {
        if (it.id !== id) return it
        updated = { ...it, ...change }
        return updated
      }),
    )
    return updated
  }

  const pendingCount = computed(() => items.value.filter((it) => it.status !== 'failed').length)
  const failedCount = computed(() => items.value.filter((it) => it.status === 'failed').length)
  const flushing = ref(false)

  // ---------------------------------------------------------------- 連線
  const navOnline = ref(hasWindow && typeof navigator !== 'undefined' ? navigator.onLine !== false : true)
  const online = computed(() => (options.online === undefined ? navOnline.value : Boolean(toValue(options.online))))
  const onOnline = (): void => {
    navOnline.value = true
  }
  const onOffline = (): void => {
    navOnline.value = false
  }

  // ---------------------------------------------------------------- 送出
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> | null = null

  function clearTimer(): void {
    clearTimeout(timer)
    timer = undefined
  }

  /** 下一筆要送的；ordered 時第一筆待送的還沒到重試時間就整個等 */
  function pickNext(now: number): OfflineQueueItem<T> | undefined {
    for (const it of items.value) {
      if (it.status === 'failed') continue
      // 其他分頁正在送（沒有 Web Locks 時才可能發生）
      if (it.status === 'sending' && it.id !== sendingId) {
        if (ordered) return undefined
        continue
      }
      if (it.nextAttemptAt <= now) return it
      if (ordered) return undefined
    }
    return undefined
  }

  async function sendOne(item: OfflineQueueItem<T>): Promise<boolean> {
    sendingId = item.id
    const sending = patch(item.id, { status: 'sending', attempts: item.attempts + 1 }) ?? item
    try {
      const result = await options.send(sending.payload, sending)
      sendingId = null
      mutate((list) => list.filter((it) => it.id !== item.id))
      options.onSent?.(sending, result)
      return true
    } catch (error) {
      sendingId = null
      // 送的期間被移除了
      if (!(storageKey ? load() : items.value).some((it) => it.id === item.id)) {
        if (storageKey) items.value = load()
        return true
      }
      const attempts = sending.attempts
      const message = errorText(error)
      if (isPermanent(error) || attempts >= maxAttempts) {
        const failed = patch(item.id, { status: 'failed', error: message, nextAttemptAt: 0 })
        if (failed) options.onFailed?.(failed, error)
      } else {
        patch(item.id, { status: 'pending', error: message, nextAttemptAt: Date.now() + offlineRetryDelay(attempts, baseDelay, maxDelay) })
      }
      return false
    }
  }

  async function drain(): Promise<void> {
    // 拿到鎖（或根本沒有其他分頁會送）時，儲存區裡的 sending 一定是上次中斷留下的
    if (storageKey) items.value = load()
    reviveStale()
    while (!stopped && online.value) {
      if (storageKey) items.value = load()
      const next = pickNext(Date.now())
      if (!next) break
      const ok = await sendOne(next)
      if (!ok && ordered) {
        // 這一筆變成「失敗」時不擋後面；只是等重試時就停
        const now = items.value.find((it) => it.id === next.id)
        if (now && now.status !== 'failed') break
      }
    }
  }

  function scheduleNext(lockBusy = false): void {
    clearTimer()
    if (stopped || !autoFlush || !online.value) return
    const waiting = items.value.filter((it) => it.status !== 'failed')
    if (!waiting.length) return
    const now = Date.now()
    let delay = lockBusy ? baseDelay : Infinity
    for (const it of waiting) {
      if (it.status === 'sending') delay = Math.min(delay, baseDelay)
      else delay = Math.min(delay, Math.max(0, it.nextAttemptAt - now))
      if (ordered) break
    }
    if (Number.isFinite(delay)) timer = setTimeout(() => void flush(), Math.max(50, delay))
  }

  function flush(): Promise<void> {
    if (running) return running
    if (stopped || !online.value) return Promise.resolve()
    clearTimer()
    flushing.value = true
    let lockBusy = false
    const task = async (): Promise<void> => {
      if (locks && storageKey) {
        await locks.request(`chpt-offline-queue:${storageKey}`, { ifAvailable: true }, async (lock) => {
          if (!lock) {
            lockBusy = true
            return
          }
          await drain()
        })
      } else {
        await drain()
      }
    }
    running = task()
      .catch(() => {
        /* Web Locks 失敗時下次再試 */
      })
      .finally(() => {
        running = null
        flushing.value = false
        scheduleNext(lockBusy)
      })
    return running
  }

  /** 手動 flush 時，等待重試中的也提前送 */
  function flushNow(): Promise<void> {
    if (!running) mutate((list) => list.map((it) => (it.status === 'pending' && it.nextAttemptAt ? { ...it, nextAttemptAt: 0 } : it)))
    return flush()
  }

  // ---------------------------------------------------------------- 對外操作
  function enqueue(payload: T, opts: OfflineQueueEnqueueOptions = {}): string {
    const id = newId()
    const item: OfflineQueueItem<T> = {
      id,
      payload,
      createdAt: Date.now(),
      attempts: 0,
      status: 'pending',
      nextAttemptAt: 0,
    }
    if (opts.label !== undefined) item.label = opts.label
    if (opts.key !== undefined) item.key = opts.key
    mutate((list) => {
      if (opts.key !== undefined) {
        const i = list.findIndex((it) => it.key === opts.key && it.status !== 'sending')
        if (i >= 0) {
          // 取代舊的（位置不變，順序仍照第一次加入）
          list[i] = { ...item, createdAt: list[i].createdAt }
          return list
        }
      }
      list.push(item)
      return list
    })
    if (autoFlush) void flush()
    // 取代時回傳的是新的 id（舊的那筆已不存在）
    return id
  }

  function retry(id?: string): Promise<void> {
    mutate((list) =>
      list.map((it) => {
        if (id !== undefined && it.id !== id) return it
        if (it.status === 'sending') return it
        if (it.status === 'failed' || it.nextAttemptAt) return { ...it, status: 'pending' as const, attempts: 0, nextAttemptAt: 0 }
        return it
      }),
    )
    return flush()
  }

  function remove(id: string): void {
    mutate((list) => list.filter((it) => it.id !== id))
  }
  function clearFailed(): void {
    mutate((list) => list.filter((it) => it.status !== 'failed'))
  }
  function clear(): void {
    mutate((list) => list.filter((it) => it.id === sendingId))
  }

  // ---------------------------------------------------------------- 監聽
  /** 其他分頁改了佇列 */
  const onStorage = (e: StorageEvent): void => {
    if (!storageKey || e.key !== storageKey) return
    items.value = load()
    if (!running) scheduleNext()
  }

  if (hasWindow) {
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    if (storageKey) window.addEventListener('storage', onStorage)
  }
  const stopWatch = watch(online, (ok) => {
    if (ok && autoFlush) void flush()
    else if (!ok) clearTimer()
  })
  if (autoFlush && online.value && pendingCount.value) {
    // 讓呼叫端先拿到回傳值、綁好畫面
    queueMicrotask(() => void flush())
  }

  function stop(): void {
    if (stopped) return
    stopped = true
    clearTimer()
    stopWatch()
    if (hasWindow) {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('storage', onStorage)
    }
  }
  if (getCurrentScope()) onScopeDispose(stop)

  return {
    items,
    pendingCount,
    failedCount,
    flushing,
    online,
    enqueue,
    flush: flushNow,
    retry,
    remove,
    clearFailed,
    clear,
    stop,
  }
}
