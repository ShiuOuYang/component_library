/**
 * useSelection — 清單 / 表格的選取邏輯
 *
 * 每個清單都要重寫一次的那段：點選、Ctrl（Mac ⌘）加選、Shift 範圍選取、全選與半選、
 * 停用的項目跳過、資料重新載入後只保留還存在的選取。畫面自己畫，這裡只管「選了哪些」。
 *
 * ```ts
 * const sel = useSelection(() => orders.value, { key: 'id' })
 * // <li v-for="o in orders" :aria-selected="sel.isSelected(o)" @click="sel.toggle(o, $event)" @keydown="sel.handleKey($event, o)">
 * // 全選：<ChptCheckbox :checked="sel.allSelected.value" :indeterminate="sel.someSelected.value" @change="sel.toggleAll()" />
 * // 批次動作：api.close(sel.selectedKeys.value)
 * ```
 *
 * - clickBehavior 'toggle'（預設，勾選清單）：點一下切換這一項；'replace'（檔案總管）：點一下只選這一項，Ctrl / ⌘ 才是加選
 * - Shift + 點選：從上一次點的項目（錨點）選到這一項；Ctrl + Shift 時加到既有的選取上。
 *   勾選清單是整段改成跟錨點一樣，本來就都一樣時當成只點了這一項
 * - handleKey：Space 切換（Shift + Space 範圍）、Ctrl / ⌘ + A 全選、Esc 清除；放在列裡的輸入框、按鈕按鍵照常是它們的
 * - isSelectable：停用的項目不會被選到（範圍、全選都會跳過）
 * - max：最多選幾個
 * - items 變了：預設移除已經不存在的選取；keepMissing（伺服器分頁）時保留
 */
import { computed, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import { isInnerKey } from './typing'

export type SelectionKey = string | number

export interface UseSelectionOptions<T> {
  /** 項目的唯一鍵：欄位名稱或函式；預設是項目本身（字串 / 數字清單） */
  key?: keyof T | ((item: T) => SelectionKey)
  /** false 時只能選一個 */
  multiple?: boolean
  /** 一般點選時的行為（見上方說明） */
  clickBehavior?: 'toggle' | 'replace'
  /** 一開始選取的鍵 */
  initial?: readonly SelectionKey[]
  /** 可以被選取的項目 */
  isSelectable?: (item: T) => boolean
  /** 最多選幾個 */
  max?: number
  /** items 變了也保留已不存在的選取（伺服器分頁時跨頁保留） */
  keepMissing?: boolean
  /** 選取改變 */
  onChange?: (keys: SelectionKey[]) => void
}

/** 點選事件的修飾鍵（MouseEvent、KeyboardEvent 都符合） */
export interface SelectionModifiers {
  shiftKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
}

export interface UseSelectionReturn<T> {
  /** 選取的鍵（Set，唯讀；用下面的函式改） */
  selected: Readonly<ShallowRef<ReadonlySet<SelectionKey>>>
  /** 依 items 順序的鍵；keepMissing 時不在 items 裡的鍵排在最後 */
  selectedKeys: ComputedRef<SelectionKey[]>
  /** 選取的項目（只含目前 items 裡的） */
  selectedItems: ComputedRef<T[]>
  count: ComputedRef<number>
  /** 可選的項目全部選了（沒有可選的項目時是 false） */
  allSelected: ComputedRef<boolean>
  /** 有選、但不是全部（全選框的半選狀態） */
  someSelected: ComputedRef<boolean>
  isSelected: (itemOrKey: T | SelectionKey) => boolean
  /** 點選：依修飾鍵處理切換、加選、範圍 */
  toggle: (item: T, modifiers?: SelectionModifiers) => void
  select: (items: T | readonly T[]) => void
  deselect: (items: T | readonly T[]) => void
  /** 直接設定選取的鍵 */
  setSelected: (keys: Iterable<SelectionKey>) => void
  selectAll: () => void
  clear: () => void
  /** 全選 ↔ 全部取消 */
  toggleAll: () => void
  /** 處理 Space / Ctrl+A / Esc；有處理時回傳 true（並 preventDefault） */
  handleKey: (event: KeyboardEvent, item?: T) => boolean
}

export function useSelection<T>(items: MaybeRefOrGetter<readonly T[]>, options: UseSelectionOptions<T> = {}): UseSelectionReturn<T> {
  const multiple = options.multiple !== false
  const max = options.max ?? Infinity

  const keyOf = (item: T): SelectionKey => {
    const k = options.key
    if (typeof k === 'function') return k(item)
    if (k !== undefined) return (item as Record<PropertyKey, unknown>)[k as PropertyKey] as SelectionKey
    return item as unknown as SelectionKey
  }
  const list = computed(() => toValue(items) ?? [])
  const indexByKey = computed(() => {
    const m = new Map<SelectionKey, number>()
    list.value.forEach((it, i) => m.set(keyOf(it), i))
    return m
  })
  const selectable = (item: T): boolean => !options.isSelectable || options.isSelectable(item)

  const selected = shallowRef<ReadonlySet<SelectionKey>>(new Set(options.initial ?? []))
  /** 錨點：Shift 範圍選取的起點（上一次一般點選或 Ctrl 點選的項目） */
  let anchor: SelectionKey | null = null

  function commit(next: Set<SelectionKey>): void {
    // 超過 max：保留先選的
    if (next.size > max) next = new Set([...next].slice(0, max))
    const prev = selected.value
    if (prev.size === next.size && [...next].every((k) => prev.has(k))) return
    selected.value = next
    options.onChange?.([...next])
  }

  const isSelected = (itemOrKey: T | SelectionKey): boolean => {
    const k = typeof itemOrKey === 'string' || typeof itemOrKey === 'number' ? itemOrKey : keyOf(itemOrKey as T)
    return selected.value.has(k)
  }

  /** from、to 之間（含）可以選的鍵 */
  function rangeKeys(from: number, to: number): SelectionKey[] {
    const [a, b] = from <= to ? [from, to] : [to, from]
    const out: SelectionKey[] = []
    for (let i = a; i <= b; i++) {
      const it = list.value[i]
      if (it !== undefined && selectable(it)) out.push(keyOf(it))
    }
    return out
  }

  function toggle(item: T, modifiers: SelectionModifiers = {}): void {
    if (!selectable(item)) return
    const k = keyOf(item)
    const additive = !!(modifiers.ctrlKey || modifiers.metaKey)
    if (!multiple) {
      commit(selected.value.has(k) && (options.clickBehavior !== 'replace' || additive) ? new Set() : new Set([k]))
      anchor = k
      return
    }
    const anchorIndex = anchor === null ? undefined : indexByKey.value.get(anchor)
    if (modifiers.shiftKey && anchorIndex !== undefined) {
      const range = rangeKeys(anchorIndex, indexByKey.value.get(k) ?? anchorIndex)
      // 勾選清單：範圍套用錨點的狀態（錨點是勾的就全勾，取消的就全取消）；檔案總管：範圍取代選取，Ctrl 時加上去
      if (options.clickBehavior === 'replace') {
        commit(new Set(additive ? [...selected.value, ...range] : range))
        return // 錨點不變，可以連續調整範圍
      }
      const on = selected.value.has(anchor as SelectionKey)
      if (range.some((r) => selected.value.has(r) !== on)) {
        const next = new Set(selected.value)
        for (const r of range) {
          if (on) next.add(r)
          else next.delete(r)
        }
        commit(next)
        return
      }
      // 整段本來就都是這樣：當成只點了這一項，按下去才有反應
    }
    anchor = k
    if (options.clickBehavior === 'replace' && !additive) {
      commit(new Set([k]))
      return
    }
    const next = new Set(selected.value)
    if (next.has(k)) next.delete(k)
    else if (next.size < max) next.add(k)
    commit(next)
  }

  const asArray = (v: T | readonly T[]): readonly T[] => (Array.isArray(v) ? (v as readonly T[]) : [v as T])
  function select(v: T | readonly T[]): void {
    const add = asArray(v).filter(selectable).map(keyOf)
    commit(multiple ? new Set([...selected.value, ...add]) : new Set(add.slice(-1)))
  }
  function deselect(v: T | readonly T[]): void {
    const next = new Set(selected.value)
    for (const it of asArray(v)) next.delete(keyOf(it))
    commit(next)
  }
  function setSelected(keys: Iterable<SelectionKey>): void {
    const arr = [...keys]
    commit(new Set(multiple ? arr : arr.slice(-1)))
  }

  const selectableKeys = computed(() => list.value.filter(selectable).map(keyOf))
  function selectAll(): void {
    if (!multiple) return
    commit(new Set([...selected.value, ...selectableKeys.value]))
  }
  function clear(): void {
    anchor = null
    commit(new Set())
  }

  const selectedKeys = computed(() => {
    const idx = indexByKey.value
    const inList = [...selected.value].filter((k) => idx.has(k)).sort((a, b) => (idx.get(a) as number) - (idx.get(b) as number))
    const missing = [...selected.value].filter((k) => !idx.has(k))
    return [...inList, ...missing]
  })
  const selectedItems = computed(() => list.value.filter((it) => selected.value.has(keyOf(it))))
  const count = computed(() => selected.value.size)
  const allSelected = computed(() => selectableKeys.value.length > 0 && selectableKeys.value.every((k) => selected.value.has(k)))
  const someSelected = computed(() => !allSelected.value && selectableKeys.value.some((k) => selected.value.has(k)))

  function toggleAll(): void {
    if (allSelected.value) {
      const next = new Set(selected.value)
      for (const k of selectableKeys.value) next.delete(k)
      commit(next)
    } else selectAll()
  }

  function handleKey(event: KeyboardEvent, item?: T): boolean {
    // 🔧 列裡放了輸入框、按鈕時，按鍵是它們的（以前打不出空白，Ctrl + A 變成全選清單）
    if (!event.defaultPrevented && isInnerKey(event)) return false
    let handled = false
    if ((event.key === ' ' || event.key === 'Spacebar') && item !== undefined) {
      toggle(item, event)
      handled = true
    } else if ((event.key === 'a' || event.key === 'A') && (event.ctrlKey || event.metaKey) && multiple) {
      selectAll()
      handled = true
    } else if (event.key === 'Escape' && selected.value.size) {
      clear()
      handled = true
    }
    if (handled) event.preventDefault()
    return handled
  }

  // 資料變了：移除已經不存在、或變成不能選的項目
  // 監看 indexByKey（會走訪陣列內容），陣列原地 push / splice 也會觸發
  watch(indexByKey, () => {
    if (options.keepMissing) return
    const idx = indexByKey.value
    const next = new Set([...selected.value].filter((k) => {
      const i = idx.get(k)
      return i !== undefined && selectable(list.value[i])
    }))
    if (anchor !== null && !idx.has(anchor)) anchor = null
    commit(next)
  })

  return {
    selected,
    selectedKeys,
    selectedItems,
    count,
    allSelected,
    someSelected,
    isSelected,
    toggle,
    select,
    deselect,
    setSelected,
    selectAll,
    clear,
    toggleAll,
    handleKey,
  }
}
