/**
 * useOperator - 目前作業員（刷卡登入的人）
 *
 * 工站電腦常是共用的：誰刷識別證就以誰的名義報工、點檢、簽核。
 * 同一個 storageKey 在整個頁面共用同一份狀態（頁首徽章與工站畫面看到的是同一個人），
 * 預設存在 localStorage：重新整理不用再刷一次，其他分頁登出也會同步。
 *
 * const { operator, login, logout } = useOperator()
 * submit({ ...report, operatorId: operator.value?.id })
 */
import { computed, effectScope, ref, type ComputedRef, type Ref } from 'vue'
import { readStoredJSON, removeStored, writeStoredJSON } from './safeStorage'

export interface Operator {
  /** 工號 */
  id: string
  /** 顯示名稱 */
  name: string
  /** 職稱、站別、權限等級 */
  role?: string
  /** 大頭照網址 */
  avatar?: string
  [key: string]: unknown
}

export interface OperatorSession {
  operator: Operator
  /** 登入時間（epoch 毫秒） */
  since: number
}

export type OperatorLogoutReason = 'manual' | 'scan' | 'switch' | 'idle'

export interface UseOperatorOptions {
  /** localStorage 的 key；false 不保存、也不與其他元件共用（預設 'chpt-operator'） */
  storageKey?: string | false
  /** 保存的登入多久後失效（毫秒，例如一班 12 小時）；0 不限（預設） */
  maxAge?: number
}

export interface UseOperatorReturn {
  /** 目前作業員；沒人登入時為 null */
  operator: ComputedRef<Operator | null>
  /** 登入時間（epoch 毫秒） */
  since: ComputedRef<number | null>
  loggedIn: ComputedRef<boolean>
  /** 以這個人登入（取代目前的人） */
  login: (operator: Operator) => void
  /** 登出 */
  logout: () => void
}

export const OPERATOR_STORAGE_KEY = 'chpt-operator'

function isSession(value: unknown): value is OperatorSession {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<OperatorSession>
  return (
    typeof v.since === 'number' &&
    !!v.operator &&
    typeof v.operator === 'object' &&
    typeof v.operator.id === 'string' &&
    typeof v.operator.name === 'string'
  )
}

interface Store {
  session: Ref<OperatorSession | null>
}
const stores = new Map<string, Store>()

function readSession(key: string): OperatorSession | null {
  return readStoredJSON<OperatorSession | null>(key, null, (v) => v === null || isSession(v))
}

function sharedStore(key: string): Store {
  const existing = stores.get(key)
  if (existing) return existing
  const session = ref<OperatorSession | null>(readSession(key))
  const store: Store = { session }
  stores.set(key, store)
  // 其他分頁登入 / 登出時同步；全域狀態不隨元件卸載
  if (typeof window !== 'undefined') {
    effectScope(true).run(() => {
      window.addEventListener('storage', (e) => {
        if (e.key !== key) return
        session.value = e.newValue ? readSession(key) : null
      })
    })
  }
  return store
}

export function useOperator(options: UseOperatorOptions = {}): UseOperatorReturn {
  const key = options.storageKey === undefined ? OPERATOR_STORAGE_KEY : options.storageKey
  const store: Store = key ? sharedStore(key) : { session: ref<OperatorSession | null>(null) }
  const maxAge = Math.max(0, options.maxAge ?? 0)

  const expired = (s: OperatorSession): boolean => maxAge > 0 && Date.now() - s.since > maxAge
  const current = computed(() => {
    const s = store.session.value
    return s && !expired(s) ? s : null
  })

  function save(next: OperatorSession | null): void {
    store.session.value = next
    if (!key) return
    if (next) writeStoredJSON(key, next)
    else removeStored(key)
  }

  // 已經過期的保存資料直接清掉
  if (store.session.value && expired(store.session.value)) save(null)

  return {
    operator: computed(() => current.value?.operator ?? null),
    since: computed(() => current.value?.since ?? null),
    loggedIn: computed(() => current.value !== null),
    login: (operator) => save({ operator: { ...operator }, since: Date.now() }),
    logout: () => save(null),
  }
}

/** 測試用：清掉共用狀態 */
export function resetOperatorStores(): void {
  stores.clear()
}
