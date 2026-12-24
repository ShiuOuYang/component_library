/**
 * v-disabled — 停用，但有焦點時先不真的停用
 *
 * 按下去之後自己停用的控制項很多：送出後等回應、翻到最後一頁、減到最小值。瀏覽器會把焦點從停用的控制項上丟掉，
 * 用鍵盤的人就看不出現在在哪裡，好了之後要重新找回來；掃描槍接著掃的下一筆也沒有地方可以輸入。
 *
 * 有焦點時改標 aria-disabled：看起來一樣是停用的（樣式要同時寫 disabled: 與 aria-disabled:），按了、打字都沒有反應，
 * 螢幕閱讀器會說它停用了，焦點留在原地；焦點離開後才真的停用。沒有焦點的跟 :disabled 一樣。
 *
 * <fieldset> 停用的是整塊，沒辦法只留一個：恢復之後把焦點還給原本那一個（這中間使用者自己去了別的地方就不動）。
 *
 * 用法：<button type="button" v-disabled="saving">…</button>
 * 元件庫裡的 button / input / select / textarea / fieldset 都用這個，不用 :disabled（tests/shared/focusRules.spec.ts 會檢查）
 */
import type { ObjectDirective } from 'vue'

type Control = HTMLButtonElement | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLFieldSetElement

interface State {
  /** 要不要停用 */
  want: boolean
  /** 現在套用的 */
  off: boolean
  /** 停用了，但焦點還在這裡 */
  held: boolean
  /** 這次更新前焦點在這裡：搬動位置（下移到最後一個，剛好停用）時會掉 */
  before: boolean
  /** 停用時最後一次擋下打字的時間 */
  typed: number
  timer?: ReturnType<typeof setTimeout>
  /** 恢復成停用前的樣子 */
  undo: () => void
}

const STATE = new WeakMap<Control, State>()

/** 留著焦點時收不到的事件，跟真的停用時一樣 */
const EVENTS = ['click', 'mousedown', 'pointerdown', 'touchstart', 'paste', 'drop', 'wheel']
/** 按鈕只有這兩個鍵有作用 */
const PRESS = new Set(['Enter', ' '])
/** 隔這麼久（毫秒）的兩個字不是同一次掃描打的 */
const SCAN_GAP = 100

function mute(event: Event): void {
  event.preventDefault()
  event.stopImmediatePropagation()
}

/** 照常往外送的：離開、關掉、瀏覽器與頁面的快捷鍵；在按鈕上還有方向鍵（工具列上換下一個） */
function passes({ key, ctrlKey, metaKey, altKey, currentTarget }: KeyboardEvent): boolean {
  if (PRESS.has(key)) return false
  return currentTarget instanceof HTMLButtonElement || ctrlKey || metaKey || altKey || key === 'Tab' || key === 'Escape' || /^F\d/.test(key)
}

/** 焦點還在 el：不真的停用，只是沒有反應 */
function hold(el: Control, state: State): void {
  const field = 'readOnly' in el ? el : null
  const readOnly = field?.readOnly
  // readOnly：輸入法正在選字的也擋得住
  if (field) field.readOnly = true
  el.setAttribute('aria-disabled', 'true')
  const onKeydown = (event: Event) => {
    if (passes(event as KeyboardEvent)) return
    if (field) state.typed = (event as KeyboardEvent).key.length === 1 ? performance.now() : 0
    mute(event)
  }
  const leave = () => {
    // 切到別的視窗時焦點還在這裡
    if (el.ownerDocument.activeElement !== el) apply(el, state)
  }
  for (const type of EVENTS) el.addEventListener(type, mute, true)
  el.addEventListener('keydown', onKeydown, true)
  el.addEventListener('blur', leave)
  state.undo = () => {
    if (field) field.readOnly = readOnly!
    el.removeAttribute('aria-disabled')
    for (const type of EVENTS) el.removeEventListener(type, mute, true)
    el.removeEventListener('keydown', onKeydown, true)
    el.removeEventListener('blur', leave)
  }
}

/** 記住整塊停用前有焦點的那一個；恢復時呼叫回傳的函式 */
function remember(box: HTMLFieldSetElement): () => void {
  const doc = box.ownerDocument
  const el = doc.activeElement
  if (!(el instanceof HTMLElement) || !box.contains(el)) return () => {}
  let away = false
  // 等的時候自己去了別的地方；只是再按一次 Enter 不算
  const go = (event: Event) => {
    if (!(event instanceof KeyboardEvent) || !PRESS.has(event.key)) away = true
  }
  const watched = ['pointerdown', 'keydown']
  for (const type of watched) doc.addEventListener(type, go, true)
  return () => {
    for (const type of watched) doc.removeEventListener(type, go, true)
    if (!away && el.isConnected && doc.activeElement === doc.body) el.focus({ preventScroll: true })
  }
}

function apply(el: Control, state: State): void {
  const { activeElement: active, body } = el.ownerDocument
  const off = state.want
  const focused = active === el || (state.before && active === body && el.isConnected)
  const held = off && focused && !(el instanceof HTMLFieldSetElement)
  // 沒有變就不動：v-can 之類的也會改 disabled
  if (off === state.off && held === state.held) return
  clearTimeout(state.timer)
  const rest = state.held && focused ? state.typed + SCAN_GAP - performance.now() : 0
  if (rest > 0) {
    // 停用時開始掃描、掃到一半恢復：等這次掃完，不然會收到半個條碼
    state.timer = setTimeout(() => apply(el, state), rest)
    return
  }
  const { undo } = state
  state.undo = () => {}
  if (off && el instanceof HTMLFieldSetElement) state.undo = remember(el)
  el.disabled = off && !held
  undo()
  if (held) hold(el, state)
  if (held && active !== el) el.focus({ preventScroll: true })
  state.off = off
  state.held = held
}

export const vDisabled: ObjectDirective<Control, boolean | undefined> = {
  created(el, { value }) {
    STATE.set(el, { want: !!value, off: !!value, held: false, before: false, typed: 0, undo: () => {} })
    if (value) el.disabled = true
  },
  beforeUpdate(el) {
    const state = STATE.get(el)
    if (state) state.before = el.ownerDocument.activeElement === el
  },
  updated(el, { value }) {
    const state = STATE.get(el)
    if (!state) return
    state.want = !!value
    apply(el, state)
    state.before = false
  },
  beforeUnmount(el) {
    const state = STATE.get(el)
    clearTimeout(state?.timer)
    state?.undo()
  },
  getSSRProps: ({ value }) => (value ? { disabled: true } : {}),
}
