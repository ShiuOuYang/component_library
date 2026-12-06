/**
 * useIdle — 偵測使用者閒置（可跨分頁同步）
 *
 * 滑鼠、鍵盤、觸控、滾輪在 timeout 毫秒內都沒有動作時 idle 變 true，一有動作就變回 false。
 *
 * - 跨分頁：同一個 sync 名稱的分頁用 BroadcastChannel 互報活動（沒有 BroadcastChannel 時退回 localStorage 的
 *   storage 事件）。在 A 分頁操作，B 分頁也不會判定閒置 —— 避免使用者還在用，另一個分頁卻把他登出。
 * - 計時用「下一個到期時間」的 setTimeout，不是每秒輪詢；活動只更新時間戳（有節流），不重排計時器。
 * - 分頁切回前景時立刻重算一次（背景分頁的計時器會被瀏覽器延後）；切回前景本身不算活動，
 *   離開太久回來的人照樣是閒置。
 * - pause()：暫停「本分頁」的活動偵測（例如閒置提醒對話框開著時，滑鼠晃過去不該自動延長），
 *   其他分頁傳來的活動與計時照常。
 *
 * 用法：
 * ```ts
 * const { idle, lastActive, reset } = useIdle({ timeout: 10 * 60_000, sync: 'app' })
 * watch(idle, (v) => v && lockScreen())
 * ```
 */
import { getCurrentScope, onScopeDispose, readonly, ref, type Ref } from 'vue'
import { writeStoredString } from './safeStorage'

export interface UseIdleOptions {
  /** 幾毫秒沒動作算閒置（預設 15 分鐘） */
  timeout?: number
  /** 跨分頁同步的名稱；false 不同步（預設 'default'） */
  sync?: string | false
  /** 算活動的事件 */
  events?: string[]
  /** 活動節流（毫秒）：這段時間內的多次活動只記一次、只廣播一次（預設 1000） */
  throttle?: number
  /** 一開始就啟用（預設 true）；false 時呼叫 start() 才開始 */
  immediate?: boolean
}

export interface UseIdleReturn {
  /** 是否已閒置 */
  idle: Readonly<Ref<boolean>>
  /** 最後一次活動的時間（epoch 毫秒；含其他分頁的活動） */
  lastActive: Readonly<Ref<number>>
  /** 是否暫停本分頁的活動偵測 */
  paused: Readonly<Ref<boolean>>
  /** 當作有活動：重設計時、通知其他分頁 */
  reset: () => void
  /** 暫停本分頁的活動偵測（計時與其他分頁的活動照常） */
  pause: () => void
  /** 恢復本分頁的活動偵測 */
  resume: () => void
  /** 開始（immediate: false 時用） */
  start: () => void
  /** 停止：移除所有監聽與計時 */
  stop: () => void
}

export const IDLE_DEFAULT_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel', 'pointerdown']

const STORAGE_PREFIX = 'chpt-idle:'

interface IdleMessage {
  type: 'active'
  at: number
}

export function useIdle(options: UseIdleOptions = {}): UseIdleReturn {
  const timeout = options.timeout ?? 15 * 60_000
  const throttle = options.throttle ?? 1000
  const events = options.events ?? IDLE_DEFAULT_EVENTS
  const syncKey = options.sync === false ? null : options.sync || 'default'
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined'

  const idle = ref(false)
  const lastActive = ref(Date.now())
  const paused = ref(false)

  let running = false
  let timer: ReturnType<typeof setTimeout> | null = null
  let lastRecorded = 0
  let channel: BroadcastChannel | null = null

  function schedule(): void {
    if (timer) clearTimeout(timer)
    timer = null
    if (!running) return
    const wait = lastActive.value + timeout - Date.now()
    if (wait <= 0) {
      idle.value = true
      return // 已閒置：等下一次活動再排
    }
    idle.value = false
    timer = setTimeout(schedule, wait)
  }

  /** 收到活動（本分頁或其他分頁） */
  function markActive(at: number): void {
    if (at <= lastActive.value && !idle.value) return
    lastActive.value = Math.max(lastActive.value, at)
    // 閒置中、或還沒有計時器時才需要重排；其他情況等原本的計時器到期再看
    if (idle.value || !timer) schedule()
  }

  function broadcast(at: number): void {
    if (!syncKey) return
    const msg: IdleMessage = { type: 'active', at }
    if (channel) {
      try {
        channel.postMessage(msg)
      } catch {
        // 頻道已關閉：忽略
      }
    } else {
      writeStoredString(STORAGE_PREFIX + syncKey, String(at))
    }
  }

  function onLocalActivity(): void {
    if (paused.value || !running) return
    const now = Date.now()
    if (now - lastRecorded < throttle && !idle.value) return
    lastRecorded = now
    markActive(now)
    broadcast(now)
  }

  function onRemote(at: unknown): void {
    if (typeof at === 'number' && Number.isFinite(at)) markActive(at)
  }
  function onChannelMessage(e: MessageEvent<IdleMessage>): void {
    if (e.data?.type === 'active') onRemote(e.data.at)
  }
  function onStorage(e: StorageEvent): void {
    if (!syncKey || e.key !== STORAGE_PREFIX + syncKey || !e.newValue) return
    onRemote(Number(e.newValue))
  }
  function onVisibility(): void {
    if (document.visibilityState === 'visible') schedule()
  }

  function start(): void {
    if (running || !isBrowser) return
    running = true
    for (const name of events) window.addEventListener(name, onLocalActivity, { passive: true, capture: true })
    document.addEventListener('visibilitychange', onVisibility)
    if (syncKey) {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(STORAGE_PREFIX + syncKey)
        channel.addEventListener('message', onChannelMessage)
      } else {
        window.addEventListener('storage', onStorage)
      }
    }
    reset()
  }

  function stop(): void {
    if (!running) return
    running = false
    if (timer) clearTimeout(timer)
    timer = null
    for (const name of events) window.removeEventListener(name, onLocalActivity, { capture: true })
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('storage', onStorage)
    if (channel) {
      channel.removeEventListener('message', onChannelMessage)
      channel.close()
      channel = null
    }
  }

  function reset(): void {
    const now = Date.now()
    lastRecorded = now
    lastActive.value = now
    idle.value = false
    schedule()
    broadcast(now)
  }

  if (options.immediate !== false) start()
  if (getCurrentScope()) onScopeDispose(stop)

  return {
    idle: readonly(idle),
    lastActive: readonly(lastActive),
    paused: readonly(paused),
    reset,
    pause: () => {
      paused.value = true
    },
    resume: () => {
      paused.value = false
    },
    start,
    stop,
  }
}
