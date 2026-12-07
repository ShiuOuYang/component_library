/**
 * useHistory — 復原 / 重做
 *
 * 記錄一個 ref 的變化，可以一步步復原、重做：
 * ```ts
 * const layout = ref({ items: [...] })
 * const { undo, redo, canUndo, canRedo, batch, undoLabel } = useHistory(layout, { capacity: 50, debounce: 400, hotkeys: true })
 *
 * batch(() => { layout.value.items.splice(i, 3) }, '刪除 3 個元件')   // 多個變更算一步，並帶名稱
 * // 按鈕：<button :disabled="!canUndo" @click="undo">復原 {{ undoLabel }}</button>
 * ```
 * - 每次變更存一份複本（預設 structuredClone，不支援時用 JSON）；內容沒變（例如改了又改回來）不記錄
 * - debounce：連續變更（打字、拖曳）停下來才記成一步
 * - 復原之後再改，後面的「重做」紀錄就丟掉
 * - capacity：最多記幾步，超過丟掉最舊的
 * - hotkeys：Ctrl+Z 復原、Ctrl+Shift+Z / Ctrl+Y 重做（Mac 用 ⌘）；焦點在輸入框時交給瀏覽器（復原打的字）
 * - 只在元件裡用時會隨元件卸載自動停止
 */
import { computed, getCurrentInstance, getCurrentScope, onScopeDispose, readonly, shallowRef, toRaw, watch, type ComputedRef, type Ref } from 'vue'
import { useHotkey } from './useHotkey'
import { useLocale } from './config'
import { zhTW } from './locale'

export interface HistoryEntry<T> {
  snapshot: T
  /** 這一步的名稱（batch / commit 給的），用來顯示「復原：刪除 3 個元件」 */
  label?: string
  /** 記錄時間（epoch 毫秒） */
  at: number
}

export interface UseHistoryOptions<T> {
  /** 最多記幾步（預設 100） */
  capacity?: number
  /** 連續變更停下來多久（毫秒）才記成一步；0 = 每次變更都記（預設） */
  debounce?: number
  /** 物件內部變更也記錄（預設 true） */
  deep?: boolean
  /** 複製一份快照 */
  clone?: (value: T) => T
  /** 比較兩個值是否相同（相同就不記）；預設比 JSON */
  isEqual?: (a: T, b: T) => boolean
  /** 註冊 Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y（預設 false） */
  hotkeys?: boolean
  /** 不自動記錄，只在呼叫 commit() 時記（預設 false） */
  manual?: boolean
}

export interface UseHistoryReturn<T> {
  /** 所有紀錄（最舊在前）；目前狀態是 history[position] */
  history: Readonly<Ref<readonly HistoryEntry<T>[]>>
  /** 目前在第幾步 */
  position: Readonly<Ref<number>>
  canUndo: ComputedRef<boolean>
  canRedo: ComputedRef<boolean>
  /** 下一次復原會復原哪一步的名稱 */
  undoLabel: ComputedRef<string | undefined>
  /** 下一次重做會重做哪一步的名稱 */
  redoLabel: ComputedRef<string | undefined>
  undo: () => boolean
  redo: () => boolean
  /** 把目前狀態記成一步（manual 模式、或想立刻記錄時）；內容沒變就不記 */
  commit: (label?: string) => boolean
  /** 執行 fn 裡的所有變更算一步 */
  batch: (fn: () => void, label?: string) => void
  /** 清空紀錄，以目前狀態為起點 */
  clear: () => void
  /** 暫停 / 恢復自動記錄（例如從伺服器重新載入資料時） */
  pause: () => void
  resume: () => void
  /** 停止記錄與快捷鍵 */
  stop: () => void
}

function defaultClone<T>(value: T): T {
  const raw = toRaw(value)
  try {
    if (typeof structuredClone === 'function') return structuredClone(raw)
  } catch {
    /* 有函式或 DOM 節點：改用 JSON */
  }
  return JSON.parse(JSON.stringify(raw)) as T
}

function defaultEqual<T>(a: T, b: T): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

export function useHistory<T>(source: Ref<T>, options: UseHistoryOptions<T> = {}): UseHistoryReturn<T> {
  const capacity = Math.max(1, options.capacity ?? 100)
  const clone = options.clone ?? defaultClone
  const isEqual = options.isEqual ?? defaultEqual

  const history = shallowRef<HistoryEntry<T>[]>([{ snapshot: clone(source.value), at: Date.now() }])
  const position = shallowRef(0)
  let paused = false
  let batching = 0
  let timer: ReturnType<typeof setTimeout> | null = null

  const current = (): HistoryEntry<T> => history.value[position.value]

  function cancelTimer(): void {
    if (timer) clearTimeout(timer)
    timer = null
  }

  function commit(label?: string): boolean {
    cancelTimer()
    if (isEqual(source.value, current().snapshot)) return false
    // 復原之後再改：丟掉後面的重做紀錄
    const next = history.value.slice(0, position.value + 1)
    next.push({ snapshot: clone(source.value), label, at: Date.now() })
    // 超過容量：丟掉最舊的（起點也算一筆，所以保留 capacity + 1 筆）
    while (next.length > capacity + 1) next.shift()
    history.value = next
    position.value = next.length - 1
    return true
  }

  /** 還沒記錄的變更先記下來，避免「改了馬上按復原」把這次變更吃掉 */
  function flushPending(): void {
    if (!options.manual && !paused && !batching) commit()
    else cancelTimer()
  }

  function apply(entry: HistoryEntry<T>): void {
    source.value = clone(entry.snapshot)
  }

  function undo(): boolean {
    flushPending()
    if (position.value === 0) return false
    position.value -= 1
    apply(current())
    return true
  }

  function redo(): boolean {
    // 有未記錄的變更時，重做紀錄已經失效
    flushPending()
    if (position.value >= history.value.length - 1) return false
    position.value += 1
    apply(current())
    return true
  }

  function batch(fn: () => void, label?: string): void {
    flushPending()
    batching += 1
    try {
      fn()
    } finally {
      batching -= 1
    }
    if (!batching) commit(label)
  }

  function clear(): void {
    cancelTimer()
    history.value = [{ snapshot: clone(source.value), at: Date.now() }]
    position.value = 0
  }

  const stopWatch = watch(
    source,
    () => {
      if (options.manual || paused || batching) return
      // 復原 / 重做套用的值和目前這一步相同，commit 會略過
      if (options.debounce) {
        cancelTimer()
        timer = setTimeout(() => commit(), options.debounce)
      } else {
        commit()
      }
    },
    { deep: options.deep ?? true },
  )

  const stops: (() => void)[] = [stopWatch]
  if (options.hotkeys) {
    // 說明文字給快捷鍵說明面板；元件外（store）沒有語系設定時用繁中
    const t = getCurrentInstance() ? useLocale().value.history : zhTW.history
    // 輸入框裡交給瀏覽器（復原打的字）
    stops.push(useHotkey('mod+z', () => undo(), { inInputs: false, description: t.undo, group: t.group }).stop)
    stops.push(useHotkey(['mod+shift+z', 'mod+y'], () => redo(), { inInputs: false, description: t.redo, group: t.group }).stop)
  }

  let stopped = false
  function stop(): void {
    if (stopped) return
    stopped = true
    cancelTimer()
    stops.forEach((fn) => fn())
  }
  if (getCurrentScope()) onScopeDispose(stop)

  return {
    history: readonly(history) as Readonly<Ref<readonly HistoryEntry<T>[]>>,
    position: readonly(position),
    canUndo: computed(() => position.value > 0),
    canRedo: computed(() => position.value < history.value.length - 1),
    undoLabel: computed(() => (position.value > 0 ? history.value[position.value].label : undefined)),
    redoLabel: computed(() => (position.value < history.value.length - 1 ? history.value[position.value + 1].label : undefined)),
    undo,
    redo,
    commit,
    batch,
    clear,
    pause: () => {
      flushPending()
      paused = true
    },
    resume: () => {
      paused = false
      // 暫停期間的變更（例如重新載入）當作新的起點，不能復原回去
      clear()
    },
    stop,
  }
}

export default useHistory
