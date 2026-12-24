/**
 * 打字的輸入框：不被中文輸入法、也不被畫面更新打斷
 *
 * - isImeKey(event)：這一下按鍵是輸入法在用的（選字、確認、取消），不是要送出、選選項或關掉視窗
 * - isInnerKey(event)：這一下按鍵是放在裡面的輸入框、按鈕要用的，外層不要拿去移動、選取
 * - v-value：取代輸入框的 :value
 *   - 組字中（還是注音、拼音）不觸發 @input，選好字才觸發一次
 *   - 內容被改寫時（轉大寫、加千分位）游標留在原來的地方，不跳到最後
 *   - v-value.lazy：離開或按 Enter 才收的（搭配 @change）。打到一半畫面更新 —— 定時刷新、倒數計時 —— 不把打的字蓋掉
 * - v-live：加在 v-model 的輸入框上，在 Android 也能邊打邊找
 *
 * 元件庫裡打字的輸入框都用這些，不用 :value（tests/shared/typingRules.spec.ts 會檢查）
 */
import type { ObjectDirective } from 'vue'

type Field = HTMLInputElement | HTMLTextAreaElement

/**
 * 輸入法正在用這一下按鍵
 *
 * 只看 isComposing 不夠：Safari 先結束組字才送確認用的 Enter，只剩 keyCode 229 認得出來
 */
export function isImeKey(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229
}

/** 打字、選值的：每個按鍵都用得到 */
const FIELD = ['textarea', 'select', '[contenteditable=""]', '[contenteditable="true"]', 'input'].join(', ')
/** 只用 Enter 和空白鍵的 */
const PRESS = ['button', 'a[href]', 'summary', ...['checkbox', 'button', 'submit', 'reset', 'file', 'color'].map((t) => `input[type="${t}"]`)].join(', ')

/**
 * 按鍵是裡面的輸入框、按鈕要用的（使用者從插槽放進來的）
 *
 * 清單、樹、格線的方向鍵、空白鍵、Enter 掛在外層，裡面放了輸入框時會連字都打不進去。
 * 裡面已經用掉的（preventDefault）也算
 */
export function isInnerKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return true
  const outer = event.currentTarget
  if (!(event.target instanceof Element) || !(outer instanceof Element) || event.target === outer) return false
  const hit = event.target.closest(`${FIELD}, ${PRESS}`)
  if (!hit || hit === outer || !outer.contains(hit)) return false
  return !hit.matches(PRESS) || event.key === 'Enter' || event.key === ' '
}

/** 注音符號與聲調 */
const BOPOMOFO = /[\u3105-\u312f\u31a0-\u31bf\u02ca\u02c7\u02cb\u02d9]/

/**
 * 組字中的內容還不能用（自己處理 compositionstart 的元件用）。
 * Android 的英文鍵盤打英文也算組字，要按空白才結束：那裡只有注音算還沒打好，其他的邊打邊收
 */
export function isUnfinished(event: Event): boolean {
  return !/android/i.test(navigator.userAgent) || BOPOMOFO.test((event as InputEvent).data ?? '')
}

interface State {
  /** 已經收下的內容 */
  seen: string
  composing: boolean
  /** 打了還沒送出 */
  typing: boolean
}

const STATE = new WeakMap<Field, State>()

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value))

/** 綁的是數字時比數字：打到 1.0、還要接著打 1.05 的時候，不改回 1 */
const sameNumber = (el: Field, value: unknown): boolean =>
  (typeof value === 'number' || el.type === 'number') && el.value.trim() !== '' && Number(el.value) === Number(value)

/** 搜尋框按 Esc 會整個清空（瀏覽器的預設行為），取消選字的那一下也算：不要連選好的字一起清掉 */
function keepSearch(el: Field): void {
  el.addEventListener('keydown', (event) => {
    if (el.type === 'search' && (event as KeyboardEvent).key === 'Escape' && isImeKey(event as KeyboardEvent)) event.preventDefault()
  })
}

/** 換掉內容，游標跟右邊的字保持一樣的距離（不支援選取的型別例如 number 沒有游標位置） */
function write(el: Field, next: string, focused: boolean): void {
  const after = focused && el.selectionEnd !== null ? el.value.length - el.selectionEnd : null
  el.value = next
  if (after === null) return
  const at = Math.max(0, el.value.length - after)
  el.setSelectionRange(at, at)
}

export const vValue: ObjectDirective<Field, unknown, 'lazy'> = {
  created(el, { modifiers }) {
    const state: State = { seen: '', composing: false, typing: false }
    STATE.set(el, state)
    keepSearch(el)
    el.addEventListener('compositionstart', () => {
      state.composing = true
    })
    // 捕獲階段：比元件自己的 @input 先收到
    el.addEventListener(
      'input',
      (event) => {
        state.typing = true
        if (state.composing && isUnfinished(event)) event.stopImmediatePropagation()
        else state.seen = el.value
      },
      true
    )
    el.addEventListener('compositionend', () => {
      state.composing = false
      // 選好字之後瀏覽器不一定再送 input；取消組字、內容沒變就不用
      if (el.value !== state.seen) el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    if (!modifiers.lazy) return
    const sent = (event: Event) => {
      if (event instanceof KeyboardEvent && (event.key !== 'Enter' || isImeKey(event))) return
      state.typing = false
    }
    for (const type of ['keydown', 'change', 'blur']) el.addEventListener(type, sent, true)
  },
  // 屬性（min、max、type）都設好之後才放得進去
  beforeMount(el, { value }) {
    el.value = text(value)
    const state = STATE.get(el)
    if (state) state.seen = el.value
  },
  beforeUpdate(el, { value, oldValue, modifiers }) {
    const state = STATE.get(el)
    const next = text(value)
    if (!state || el.value === next) return
    const focused = el.ownerDocument.activeElement === el
    // 綁的內容變了（換了一筆、別人改了）就跟著變；沒變只是畫面更新，打到一半的留著
    const busy = state.composing || (modifiers.lazy && state.typing && value === oldValue) || sameNumber(el, value)
    if (focused && busy) return
    write(el, next, focused)
    state.seen = el.value
  },
  getSSRProps: ({ value }) => ({ value: text(value) }),
}

export const vLive: ObjectDirective<Field> = {
  created(el) {
    keepSearch(el)
    el.addEventListener(
      'input',
      (event) => {
        // v-model 組字中不更新，看的是它自己記在元素上的 composing
        if ((event as InputEvent).isComposing && !isUnfinished(event)) (el as Field & { composing?: boolean }).composing = false
      },
      true
    )
  },
}
