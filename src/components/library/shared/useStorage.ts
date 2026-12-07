/**
 * useStorage — 存在瀏覽器（localStorage / sessionStorage）的響應式狀態
 *
 * 記住使用者的偏好、草稿、最近選的產線…重新整理不會不見：
 * ```ts
 * const { state: prefs } = useStorage('mes:prefs', { density: 'comfortable', pageSize: 20 }, { mergeDefaults: true })
 * prefs.value.pageSize = 50 // 自動寫回 localStorage
 *
 * const { state: line } = useStorage('mes:line', 'SMT-1')           // 字串原樣存
 * const { state: draft, reset } = useStorage('wo:draft', {}, { storage: 'session', debounce: 500 })
 * ```
 * - 型別由預設值推斷：字串原樣存、數字 / 布林轉字串、Date 存 ISO、Map / Set / 物件 / 陣列存 JSON；也可以自己給 serializer
 * - 同一個 key 在其他分頁改了會同步過來（storage 事件）；同一頁多個 useStorage 用同一個 key 也會互相同步
 * - 讀不到、資料壞掉、validate 不合格時用預設值，不會丟錯；私密瀏覽或空間滿了寫不進去時 error 會告訴你
 * - 沒存過的時候不寫入預設值（storage 保持乾淨），改成和預設值不同才寫
 * - version + migrate：資料格式改版時把舊資料轉成新格式（沒有版本的舊資料當作第 0 版）
 * - ttl：存多久後失效（毫秒），每次寫入重新計時
 * - key 可以是 ref / getter（例如依登入者切換），換 key 時先把尚未寫入的變更寫到舊 key，再讀新 key
 */
import { getCurrentScope, onScopeDispose, readonly, ref, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

/** 和 Storage 相同的最小介面（可以傳自己的實作，例如記憶體儲存） */
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface StorageSerializer<T> {
  read: (raw: string) => T
  write: (value: T) => string
}

export type StorageErrorType = 'unavailable' | 'quota' | 'read' | 'write'
export interface StorageError {
  type: StorageErrorType
  cause?: unknown
}

export interface UseStorageOptions<T> {
  /** 存在哪裡：'local'（預設）、'session' 或自訂的 StorageLike */
  storage?: 'local' | 'session' | StorageLike
  /** 自訂讀寫格式；不給就依預設值的型別推斷 */
  serializer?: StorageSerializer<T>
  /** 存的物件缺少欄位時用預設值補上（物件才有效；給函式可以自己合併） */
  mergeDefaults?: boolean | ((stored: T, defaults: T) => T)
  /** 檢查讀到的資料；回傳 false 就用預設值 */
  validate?: (value: unknown) => boolean
  /** 資料格式版本；和存的版本不同時呼叫 migrate，沒有 migrate 就用預設值 */
  version?: number
  /** 把舊版資料轉成新版（from = 舊版本，沒有版本的舊資料是 0） */
  migrate?: (data: unknown, from: number) => T
  /** 存多久後失效（毫秒）；每次寫入重新計時 */
  ttl?: number
  /** 物件內部變更也寫入（預設 true） */
  deep?: boolean
  /** 延遲寫入（毫秒）；頻繁變更（拖曳、打字）時用。離開頁面或元件卸載時會立刻寫入 */
  debounce?: number
  /** 監聽其他分頁的變更（預設 true） */
  syncTabs?: boolean
  /** 沒存過時也把預設值寫進去（預設 false） */
  writeDefaults?: boolean
  /** 讀寫失敗時呼叫 */
  onError?: (error: StorageError) => void
}

export interface UseStorageReturn<T> {
  /** 目前的值；改它就會寫回 storage */
  state: Ref<T>
  /** 最後一次讀寫的錯誤；成功後清掉 */
  error: Readonly<Ref<StorageError | null>>
  /** storage 裡有這個 key（不是只有預設值） */
  stored: Readonly<Ref<boolean>>
  /** 回到預設值並刪掉 storage 裡的資料 */
  reset: () => void
  /** 立刻寫入延遲中的變更 */
  flush: () => void
  /** 重新從 storage 讀取 */
  reload: () => void
  /** 停止監聽（卸載時會自動呼叫） */
  stop: () => void
}

// ---- 預設的讀寫格式 ----
const JSON_SERIALIZER: StorageSerializer<unknown> = { read: (raw) => JSON.parse(raw) as unknown, write: (v) => JSON.stringify(v) }

/** 依預設值的型別挑讀寫格式 */
export function inferSerializer<T>(defaults: T): StorageSerializer<T> {
  let s: StorageSerializer<unknown>
  if (typeof defaults === 'string') s = { read: (raw) => raw, write: (v) => String(v) }
  else if (typeof defaults === 'number')
    s = {
      read: (raw) => {
        const n = Number(raw)
        if (raw.trim() === '' || Number.isNaN(n)) throw new Error('not a number')
        return n
      },
      write: (v) => String(v),
    }
  else if (typeof defaults === 'boolean')
    s = {
      read: (raw) => {
        if (raw !== 'true' && raw !== 'false') throw new Error('not a boolean')
        return raw === 'true'
      },
      write: (v) => String(v),
    }
  else if (defaults instanceof Date)
    s = {
      read: (raw) => {
        const d = new Date(raw)
        if (Number.isNaN(d.getTime())) throw new Error('invalid date')
        return d
      },
      write: (v) => (v as Date).toISOString(),
    }
  else if (defaults instanceof Map) s = { read: (raw) => new Map(JSON.parse(raw) as [unknown, unknown][]), write: (v) => JSON.stringify([...(v as Map<unknown, unknown>)]) }
  else if (defaults instanceof Set) s = { read: (raw) => new Set(JSON.parse(raw) as unknown[]), write: (v) => JSON.stringify([...(v as Set<unknown>)]) }
  else s = JSON_SERIALIZER
  return s as StorageSerializer<T>
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype
}

function isQuotaError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const { name, code } = e as { name?: string; code?: number }
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014
}

function resolveStorage(option: UseStorageOptions<unknown>['storage']): StorageLike | null {
  if (option && typeof option === 'object') return option
  try {
    if (typeof window === 'undefined') return null
    return option === 'session' ? window.sessionStorage : window.localStorage
  } catch {
    // 停用儲存空間時，連讀取 localStorage 屬性都會丟錯
    return null
  }
}

/** 同一頁裡同一個 key 的其他 useStorage 也要知道 */
const SAME_PAGE_EVENT = 'chpt-storage'
interface SamePageDetail {
  storage: StorageLike
  key: string
  raw: string | null
  source: symbol
}

/** 有版本或期限時，存的是 {"v":版本,"e":到期時間,"d":資料字串} */
interface Envelope {
  v?: number
  e?: number
  d: string
}
function parseEnvelope(raw: string): Envelope | null {
  if (!raw.startsWith('{')) return null
  try {
    const o = JSON.parse(raw) as unknown
    if (isPlainObject(o) && typeof o.d === 'string' && (o.v === undefined || typeof o.v === 'number') && (o.e === undefined || typeof o.e === 'number')) {
      return o as unknown as Envelope
    }
  } catch {
    /* 不是包裝格式 */
  }
  return null
}

export function useStorage<T>(key: MaybeRefOrGetter<string>, defaults: T, options: UseStorageOptions<T> = {}): UseStorageReturn<T> {
  const serializer = options.serializer ?? inferSerializer(defaults)
  const wrapped = options.version !== undefined || !!options.ttl
  const version = options.version ?? 0
  const source = Symbol('useStorage')
  const isBrowser = typeof window !== 'undefined'

  const storage = resolveStorage(options.storage as UseStorageOptions<unknown>['storage'])
  const error = shallowRef<StorageError | null>(null)
  const stored = ref(false)

  function report(e: StorageError): void {
    error.value = e
    options.onError?.(e)
  }

  /** 預設值的複本（不要讓使用者改到 defaults 本身） */
  function freshDefaults(): T {
    try {
      return serializer.read(serializer.write(defaults))
    } catch {
      return defaults
    }
  }
  const defaultRaw = (() => {
    try {
      return serializer.write(defaults)
    } catch {
      return null
    }
  })()

  function merge(value: T): T {
    const m = options.mergeDefaults
    if (!m) return value
    if (typeof m === 'function') return m(value, freshDefaults())
    if (isPlainObject(value) && isPlainObject(defaults)) return { ...(freshDefaults() as Record<string, unknown>), ...value } as T
    return value
  }

  /** storage 裡目前的字串（判斷同步來的是不是自己寫的） */
  let lastRaw: string | null = null
  /** 目前 storage 代表的值序列化後的樣子（值沒變就不寫，外部同步過來的值也不會被寫回去） */
  let lastInner: string | null = null
  let currentKey = toValue(key)

  function readRaw(k: string): string | null {
    if (!storage) return null
    try {
      return storage.getItem(k)
    } catch (e) {
      report({ type: 'unavailable', cause: e })
      return null
    }
  }

  /** 把 storage 的字串轉成值；不能用就回傳 undefined；needsRewrite = 遷移過，要寫回新格式 */
  function decode(raw: string): { value: T; needsRewrite: boolean } | undefined {
    let inner = raw
    let from = version
    if (wrapped) {
      const env = parseEnvelope(raw)
      if (env) {
        if (env.e !== undefined && env.e <= Date.now()) return undefined
        inner = env.d
        from = env.v ?? 0
      } else {
        // 沒有包裝的舊資料：當作第 0 版
        from = 0
      }
    }
    try {
      let value: T
      let needsRewrite = false
      if (from !== version) {
        if (!options.migrate) return undefined
        let old: unknown
        try {
          old = serializer.read(inner)
        } catch {
          old = inner
        }
        value = options.migrate(old, from)
        needsRewrite = true
      } else {
        value = serializer.read(inner)
      }
      if (options.validate && !options.validate(value)) return undefined
      return { value: merge(value), needsRewrite }
    } catch (e) {
      report({ type: 'read', cause: e })
      return undefined
    }
  }

  function encode(inner: string): string {
    if (!wrapped) return inner
    const env: Envelope = { d: inner }
    if (options.version !== undefined) env.v = version
    if (options.ttl) env.e = Date.now() + options.ttl
    return JSON.stringify(env)
  }

  function innerOf(value: T): string | null {
    try {
      return serializer.write(value)
    } catch {
      return null
    }
  }

  /** 把 storage 的字串變成值，並記下 lastRaw / lastInner */
  function fromRaw(k: string, raw: string | null): T {
    lastRaw = raw
    stored.value = raw !== null
    if (raw === null) {
      lastInner = defaultRaw
      return freshDefaults()
    }
    const decoded = decode(raw)
    if (!decoded) {
      // 過期、版本不合、驗證不過：當作沒有（過期的順手刪掉）
      if (wrapped && parseEnvelope(raw)?.e !== undefined) removeRaw(k)
      lastInner = defaultRaw
      return freshDefaults()
    }
    if (decoded.needsRewrite) {
      pendingRewrite = true
      lastInner = null
    } else {
      lastInner = innerOf(decoded.value)
    }
    return decoded.value
  }
  function load(k: string): T {
    return fromRaw(k, readRaw(k))
  }

  let pendingRewrite = false
  const state = ref(load(currentKey)) as Ref<T>
  if (storage === null && isBrowser && !(options.storage && typeof options.storage === 'object')) report({ type: 'unavailable' })

  function notify(k: string, raw: string | null): void {
    if (!isBrowser || !storage) return
    window.dispatchEvent(new CustomEvent<SamePageDetail>(SAME_PAGE_EVENT, { detail: { storage, key: k, raw, source } }))
  }

  function removeRaw(k: string): void {
    if (!storage) return
    try {
      storage.removeItem(k)
    } catch (e) {
      report({ type: 'unavailable', cause: e })
    }
    lastRaw = null
    lastInner = defaultRaw
    stored.value = false
  }

  function write(k: string, value: T): void {
    if (!storage) return
    let inner: string
    let raw: string
    try {
      inner = serializer.write(value)
      raw = encode(inner)
    } catch (e) {
      report({ type: 'write', cause: e })
      return
    }
    // 值沒變就不寫；沒存過而且等於預設值也不寫（storage 保持乾淨），除非 writeDefaults
    if (inner === lastInner && (lastRaw !== null || !options.writeDefaults)) return
    try {
      storage.setItem(k, raw)
    } catch (e) {
      report({ type: isQuotaError(e) ? 'quota' : 'write', cause: e })
      return
    }
    lastRaw = raw
    lastInner = inner
    stored.value = true
    error.value = null
    notify(k, raw)
  }

  // ---- 寫入（可延遲） ----
  let timer: ReturnType<typeof setTimeout> | null = null
  let dirty = false
  function scheduleWrite(): void {
    dirty = true
    if (!options.debounce) return flush()
    if (timer) clearTimeout(timer)
    timer = setTimeout(flush, options.debounce)
  }
  function flush(): void {
    if (timer) clearTimeout(timer)
    timer = null
    if (!dirty) return
    dirty = false
    write(currentKey, state.value)
  }

  const stopState = watch(state, scheduleWrite, { deep: options.deep ?? true })

  /** 套用外部來的值（其他分頁、同頁其他 useStorage、reload）；lastInner 已經更新，watch 觸發時不會寫回去 */
  function apply(value: T): void {
    state.value = value
  }

  function cancelPending(): void {
    if (timer) clearTimeout(timer)
    timer = null
    dirty = false
  }

  function onExternal(k: string, raw: string | null): void {
    if (k !== currentKey || raw === lastRaw) return
    cancelPending()
    apply(fromRaw(k, raw))
  }

  const cleanups: (() => void)[] = []
  if (isBrowser && storage) {
    const onSamePage = (e: Event): void => {
      const d = (e as CustomEvent<SamePageDetail>).detail
      if (!d || d.source === source || d.storage !== storage) return
      onExternal(d.key, d.raw)
    }
    window.addEventListener(SAME_PAGE_EVENT, onSamePage)
    cleanups.push(() => window.removeEventListener(SAME_PAGE_EVENT, onSamePage))
    if (options.syncTabs !== false) {
      const onStorage = (e: StorageEvent): void => {
        if (e.storageArea !== storage) return
        // key 為 null = 其他分頁 clear()
        if (e.key === null) onExternal(currentKey, null)
        else onExternal(e.key, e.newValue)
      }
      window.addEventListener('storage', onStorage)
      cleanups.push(() => window.removeEventListener('storage', onStorage))
    }
    if (options.debounce) {
      // 關分頁 / 換頁前把延遲中的變更寫進去
      window.addEventListener('pagehide', flush)
      cleanups.push(() => window.removeEventListener('pagehide', flush))
    }
  }

  // 換 key：先把舊 key 的變更寫完，再讀新 key
  const stopKey = watch(
    () => toValue(key),
    (next) => {
      flush()
      currentKey = next
      pendingRewrite = false
      apply(load(next))
      if (pendingRewrite) {
        pendingRewrite = false
        write(next, state.value)
      }
    },
  )

  // 遷移過的資料寫回新格式；writeDefaults 時沒存過就先寫入預設值
  if (pendingRewrite || (options.writeDefaults && lastRaw === null)) {
    pendingRewrite = false
    write(currentKey, state.value)
  }

  function reset(): void {
    cancelPending()
    const had = lastRaw !== null
    removeRaw(currentKey)
    apply(freshDefaults())
    if (had) notify(currentKey, null)
  }

  function reload(): void {
    cancelPending()
    apply(load(currentKey))
  }

  let stopped = false
  function stop(): void {
    if (stopped) return
    stopped = true
    flush()
    stopState()
    stopKey()
    cleanups.splice(0).forEach((fn) => fn())
  }
  if (getCurrentScope()) onScopeDispose(stop)

  return { state, error: readonly(error), stored: readonly(stored), reset, flush, reload, stop }
}

export default useStorage
