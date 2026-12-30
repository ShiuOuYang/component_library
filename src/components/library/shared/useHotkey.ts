/**
 * useHotkey — 註冊鍵盤快捷鍵
 *
 * - 快捷鍵字串與 ChptCommandPalette 相同：'mod+s'（Mac ⌘S、其他平台 Ctrl+S）、'shift+?'、'esc'、'g'
 * - 注音 / 中文輸入法選字中（isComposing）不觸發
 * - 預設：有 Ctrl / ⌘ / Alt 的組合鍵在輸入框裡也會觸發（Ctrl+S 存檔），單鍵（/、j、?）在輸入框裡不觸發，免得打字時被攔截
 * - 元件卸載（或 effect scope 結束）時自動移除
 * - 給 description 的快捷鍵會登記到 useHotkeyList()，可以拿來做「快捷鍵說明」面板
 */
import { computed, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import { isMac, matchHotkey, parseHotkey } from './commandSearch'
import { isImeKey } from './typing'

export interface UseHotkeyOptions {
  /** 是否啟用（可給 ref / getter，例如對話框開著時才啟用） */
  enabled?: MaybeRefOrGetter<boolean>
  /** 監聽的對象；預設 window。給元素時只有焦點在元素裡才觸發 */
  target?: MaybeRefOrGetter<EventTarget | null | undefined>
  /** 監聽 keydown（預設）或 keyup */
  event?: 'keydown' | 'keyup'
  /** 觸發時呼叫 preventDefault（預設 true，例如攔下瀏覽器的 Ctrl+S） */
  preventDefault?: boolean
  /** 觸發時呼叫 stopPropagation（預設 false） */
  stopPropagation?: boolean
  /** 焦點在輸入框時是否觸發；預設依快捷鍵而定：有 Ctrl / ⌘ / Alt 才觸發 */
  inInputs?: boolean
  /** 長按時重複觸發（預設 false） */
  repeat?: boolean
  /** 說明文字；有給才會登記到 useHotkeyList() */
  description?: string
  /** 分組（說明面板用，例如「編輯」「導覽」） */
  group?: string
}

export interface HotkeyEntry {
  id: number
  hotkeys: string[]
  description: string
  group: string
  enabled: boolean
}

export interface UseHotkeyReturn {
  /** 移除監聽（也會從說明清單移除） */
  stop: () => void
}

let nextId = 1
const registry = shallowRef<Map<number, { hotkeys: string[]; description: string; group: string; enabled: () => boolean }>>(new Map())

const NON_TEXT_INPUTS = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image'])

/** 焦點是否在可輸入文字的地方（input / textarea / select / contenteditable） */
export function isEditableTarget(el: EventTarget | null | undefined): boolean {
  if (!el || typeof (el as Element).tagName !== 'string') return false
  const node = el as HTMLElement
  // 看不見、還沒開始打的（Excel 編輯器選好的那一格）：F9、Esc 還是頁面的
  if (node.dataset?.standby !== undefined) return false
  if (node.isContentEditable) return true
  const tag = node.tagName
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') return !NON_TEXT_INPUTS.has(((node as HTMLInputElement).type || 'text').toLowerCase())
  return false
}

function hasModifier(hotkey: string): boolean {
  const h = parseHotkey(hotkey)
  return h.mod || h.ctrl || h.meta || h.alt
}

/**
 * 註冊快捷鍵。
 *
 * @example
 * useHotkey('mod+s', () => save(), { description: '儲存' })
 * useHotkey(['/', 'mod+k'], () => searchInput.value?.focus(), { description: '搜尋' })
 */
export function useHotkey(
  hotkey: MaybeRefOrGetter<string | string[]>,
  handler: (event: KeyboardEvent, hotkey: string) => void,
  options: UseHotkeyOptions = {},
): UseHotkeyReturn {
  const list = computed(() => {
    const v = toValue(hotkey)
    return (Array.isArray(v) ? v : [v]).filter((h) => typeof h === 'string' && h.trim())
  })
  const enabled = () => (options.enabled === undefined ? true : !!toValue(options.enabled))

  function onKey(raw: Event) {
    const e = raw as KeyboardEvent
    if (!enabled() || isImeKey(e)) return
    if (e.repeat && !options.repeat) return
    const mac = isMac()
    const hit = list.value.find((h) => matchHotkey(e, h, mac))
    if (!hit) return
    const origin = (typeof e.composedPath === 'function' ? e.composedPath()[0] : null) ?? e.target
    const allowInInputs = options.inInputs ?? hasModifier(hit)
    if (!allowInInputs && isEditableTarget(origin)) return
    if (options.preventDefault !== false) e.preventDefault()
    if (options.stopPropagation) e.stopPropagation()
    handler(e, hit)
  }

  const type = options.event ?? 'keydown'
  const current = shallowRef<EventTarget | null>(null)
  const detach = () => {
    current.value?.removeEventListener(type, onKey)
    current.value = null
  }
  const stopWatch = watch(
    () => (options.target === undefined ? (typeof window === 'undefined' ? null : window) : toValue(options.target) ?? null),
    (t) => {
      detach()
      if (!t) return
      t.addEventListener(type, onKey)
      current.value = t
    },
    { immediate: true },
  )

  const id = nextId++
  const stopList = options.description
    ? watch(
        list,
        (hotkeys) => {
          const map = new Map(registry.value)
          map.set(id, { hotkeys, description: options.description!, group: options.group ?? '', enabled })
          registry.value = map
        },
        { immediate: true },
      )
    : null
  function unregister() {
    stopList?.()
    if (!registry.value.has(id)) return
    const map = new Map(registry.value)
    map.delete(id)
    registry.value = map
  }

  let stopped = false
  const stop = () => {
    if (stopped) return
    stopped = true
    stopWatch()
    detach()
    unregister()
  }
  if (getCurrentScope()) onScopeDispose(stop)
  return { stop }
}

/**
 * 目前登記的快捷鍵（有 description 的 useHotkey），依註冊順序；
 * enabled 反映當下是否啟用。拿來做「按 ? 顯示快捷鍵」的說明面板。
 */
export function useHotkeyList(): ComputedRef<HotkeyEntry[]> {
  return computed(() =>
    [...registry.value.entries()].map(([id, e]) => ({ id, hotkeys: e.hotkeys, description: e.description, group: e.group, enabled: e.enabled() })),
  )
}
