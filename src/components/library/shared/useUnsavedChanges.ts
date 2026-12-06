import { computed, getCurrentScope, onScopeDispose, shallowRef, toRaw, toValue, watch, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import type { Router } from 'vue-router'
import { useOptionalRouter } from './useOptionalRouter'
import { hasConfirmHost, useConfirm } from './useConfirm'
import { useLocale } from './config'

/**
 * useUnsavedChanges（CHPT 主題） - 未儲存變更的離開提醒
 *
 * 表單改到一半就關分頁、按瀏覽器上一頁或點側欄換頁，修改就全沒了。這個 composable：
 * - 比較目前的值與「上次儲存時」的值（深比較），得到 dirty
 * - dirty 時關閉 / 重新整理分頁 → 瀏覽器內建的「確定要離開嗎？」（beforeunload）
 * - dirty 時切換路由 → 用 useConfirm 問「離開 / 留下」（有 ChptConfirmHost 時），沒有時退回 window.confirm
 * - 同一頁只改 query / hash（例如篩選條件同步到網址）預設不攔
 * - 頁面上同時有多個表單 dirty，只問一次
 *
 * ```ts
 * const form = reactive({ name: '', qty: 0 })
 * const { dirty, markSaved, confirmLeave } = useUnsavedChanges(() => form)
 *
 * async function save() {
 *   await api.save(form)
 *   markSaved()          // 以目前的值當新的基準
 * }
 * // 關抽屜、切頁籤這類不是路由的「離開」：
 * async function closeDrawer() {
 *   if (await confirmLeave()) open.value = false
 * }
 * ```
 */

export interface UseUnsavedChangesOptions {
  /** 自己判斷是否有未儲存變更（給了就不做深比較） */
  isDirty?: () => boolean
  /** 暫時關閉提醒（例如唯讀模式） */
  enabled?: MaybeRefOrGetter<boolean>
  /** 關閉 / 重新整理分頁時提醒，預設 true */
  beforeUnload?: boolean
  /** 切換路由時提醒（需要 vue-router），預設 true */
  router?: boolean
  /** 只改 query / hash、路徑相同時不提醒，預設 true */
  ignoreSamePath?: boolean
  /** 對話框標題 / 說明 / 按鈕文字（預設取語系） */
  title?: string
  message?: string
  leaveText?: string
  stayText?: string
  /** 自訂詢問方式；回傳 true 表示可以離開 */
  confirm?: () => boolean | Promise<boolean>
  /** 使用者確認離開後呼叫（例如清掉草稿） */
  onLeave?: () => void
}

export interface UseUnsavedChangesReturn {
  /** 是否有未儲存變更 */
  dirty: ComputedRef<boolean>
  /** 以目前的值當作新的「已儲存」基準 */
  markSaved: () => void
  /** 沒有變更直接回 true；有變更時詢問，使用者選離開才回 true */
  confirmLeave: () => Promise<boolean>
  /** 執行 fn 期間不攔（例如刪除後導回列表、儲存後跳頁） */
  bypass: <T>(fn: () => T | Promise<T>) => Promise<T>
}

// ---------------------------------------------------------------------------
// 深比較與快照：只處理表單會出現的資料（基本型別、Date、陣列、一般物件、Map、Set）
// ---------------------------------------------------------------------------

/** @internal */
export function snapshot<T>(value: T): T {
  const v = toRaw(value) as unknown
  if (v === null || typeof v !== 'object') return v as T
  if (v instanceof Date) return new Date(v.getTime()) as T
  if (Array.isArray(v)) return v.map((x) => snapshot(x)) as T
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, snapshot(x)])) as T
  if (v instanceof Set) return new Set([...v].map((x) => snapshot(x))) as T
  const proto = Object.getPrototypeOf(v)
  // File、Blob 之類的物件不複製，比參照
  if (proto !== Object.prototype && proto !== null) return v as T
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(v)) out[key] = snapshot((v as Record<string, unknown>)[key])
  return out as T
}

/** @internal */
export function isSame(a: unknown, b: unknown): boolean {
  // 不能先 toRaw：要經過 reactive proxy 讀取，computed 才追蹤得到每個欄位
  if (Object.is(a, b)) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((x, i) => isSame(x, (b as unknown[])[i]))
  }
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size) return false
    for (const [k, x] of a) if (!b.has(k) || !isSame(x, b.get(k))) return false
    return true
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set) || !(b instanceof Set) || a.size !== b.size) return false
    for (const x of a) if (!b.has(x)) return false
    return true
  }
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  if (ka.length !== kb.length) return false
  return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && isSame((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

// ---------------------------------------------------------------------------
// 全域登記：beforeunload 監聽與路由守衛各只裝一個，多個表單 dirty 時只問一次
// ---------------------------------------------------------------------------

interface Entry {
  dirty: () => boolean
  beforeUnload: boolean
  router: Router | null
  ignoreSamePath: boolean
  ask: () => Promise<boolean>
  onLeave?: () => void
}

const entries = new Set<Entry>()
const guards = new Map<Router, { count: number; remove: () => void }>()
let unloadBound = false
let pending: Promise<boolean> | null = null

function onBeforeUnload(event: BeforeUnloadEvent): void {
  for (const e of entries) {
    if (e.beforeUnload && e.dirty()) {
      event.preventDefault()
      // 舊版瀏覽器要設 returnValue 才會跳提示（文字會被忽略，顯示瀏覽器自己的訊息）
      event.returnValue = ''
      return
    }
  }
}

function syncUnloadListener(): void {
  if (typeof window === 'undefined') return
  const need = [...entries].some((e) => e.beforeUnload)
  if (need && !unloadBound) window.addEventListener('beforeunload', onBeforeUnload)
  if (!need && unloadBound) window.removeEventListener('beforeunload', onBeforeUnload)
  unloadBound = need
}

/** 同時有多個詢問（連點兩次連結、兩個表單）時共用同一個對話框 */
function askOnce(entry: Entry, dirtyOnes: Entry[]): Promise<boolean> {
  if (pending) return pending
  pending = entry.ask().then((ok) => {
    pending = null
    if (ok) dirtyOnes.forEach((e) => e.onLeave?.())
    return ok
  })
  return pending
}

function addRouterGuard(router: Router): void {
  const existing = guards.get(router)
  if (existing) {
    existing.count++
    return
  }
  const remove = router.beforeEach((to, from) => {
    const dirtyOnes = [...entries].filter((e) => e.router === router && e.dirty() && !(e.ignoreSamePath && to.path === from.path))
    if (!dirtyOnes.length) return true
    return askOnce(dirtyOnes[0], dirtyOnes)
  })
  guards.set(router, { count: 1, remove })
}

function removeRouterGuard(router: Router): void {
  const g = guards.get(router)
  if (!g) return
  if (--g.count > 0) return
  g.remove()
  guards.delete(router)
}

// ---------------------------------------------------------------------------

export function useUnsavedChanges(source?: MaybeRefOrGetter<unknown>, options: UseUnsavedChangesOptions = {}): UseUnsavedChangesReturn {
  const { router: injectedRouter } = useOptionalRouter()
  const i18n = useLocale()
  const { confirm } = useConfirm()

  const read = () => (source === undefined ? undefined : toValue(source))
  const baseline = shallowRef<unknown>(snapshot(read()))
  let bypassing = 0

  const dirty = computed(() => {
    if (options.enabled !== undefined && !toValue(options.enabled)) return false
    if (options.isDirty) return options.isDirty()
    return !isSame(read(), baseline.value)
  })

  function markSaved(): void {
    baseline.value = snapshot(read())
  }

  async function ask(): Promise<boolean> {
    if (options.confirm) return !!(await options.confirm())
    const t = i18n.value.unsavedChanges
    const title = options.title || t.title
    const message = options.message || t.message
    if (hasConfirmHost()) {
      return confirm({ title, message, type: 'warning', confirmText: options.leaveText || t.leave, cancelText: options.stayText || t.stay, focus: 'cancel' })
    }
    // 沒掛 ChptConfirmHost：退回瀏覽器內建對話框，至少不會卡住導覽
    return typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm(`${title}\n${message}`) : true
  }

  const entry: Entry = {
    dirty: () => bypassing === 0 && dirty.value,
    beforeUnload: options.beforeUnload !== false,
    router: options.router === false ? null : injectedRouter,
    ignoreSamePath: options.ignoreSamePath !== false,
    ask,
    onLeave: options.onLeave,
  }

  async function confirmLeave(): Promise<boolean> {
    if (!entry.dirty()) return true
    return askOnce(entry, [entry])
  }

  async function bypass<T>(fn: () => T | Promise<T>): Promise<T> {
    bypassing++
    try {
      return await fn()
    } finally {
      bypassing--
    }
  }

  // 沒有任何變更時不必掛監聽（beforeunload 監聽會讓部分瀏覽器停用往返快取）
  let registered = false
  function register(): void {
    if (registered) return
    registered = true
    entries.add(entry)
    syncUnloadListener()
    if (entry.router) addRouterGuard(entry.router)
  }
  function unregister(): void {
    if (!registered) return
    registered = false
    entries.delete(entry)
    syncUnloadListener()
    if (entry.router) removeRouterGuard(entry.router)
  }
  watch(dirty, (d) => (d ? register() : unregister()), { immediate: true })

  if (getCurrentScope()) onScopeDispose(unregister)

  return { dirty, markSaved, confirmLeave, bypass }
}

export default useUnsavedChanges
