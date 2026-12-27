/**
 * 打字的輸入框：不被中文輸入法、也不被畫面更新打斷
 *
 * - isImeKey(event)：這一下按鍵是輸入法在用的（選字、確認、取消），不是要送出、選選項或關掉視窗
 * - isInnerKey(event)：這一下按鍵是放在裡面的輸入框、按鈕要用的，外層不要拿去移動、選取
 * - isShortcut(event)：這一下是瀏覽器、系統的快捷鍵（按著 Ctrl、⌘ 或 Alt），不是要移動、縮放、改內容
 * - v-value：取代輸入框的 :value
 *   - 組字中（還是注音、拼音）不觸發 @input，選好字才觸發一次
 *   - 內容被改寫時（轉大寫、加千分位）游標留在原來的地方，不跳到最後
 *   - 打的字外面沒有全收（只收數字、去掉空白、超過上限），離開時照收下的顯示；打的時候不改，字才不會打到一半不見
 *   - v-value.lazy：離開或按 Enter 才收的（搭配 @change）。打到一半畫面更新 —— 定時刷新、倒數計時 —— 不把打的字蓋掉；
 *     送出去了外面沒收下（超過範圍、確認視窗按了取消），改回原本的
 * - v-live：加在 v-model 的輸入框上，在 Android 也能邊打邊找
 *
 * 手機、平板的螢幕鍵盤：
 * - v-bind="AS_TYPED"：編號、代碼、搜尋字照打的送出，不自動改字
 * - useEnterHint()：按 Enter 要做事的，鍵盤上的 Enter 才不會變成「下一個」
 * - useNumberKeyboard()：打數字用哪一種鍵盤（要負號的、要小數點的）
 *
 * 元件庫裡打字的輸入框都用這些，不用 :value（tests/shared/typingRules.spec.ts、keyboardRules.spec.ts 會檢查）
 */
import { computed, getCurrentInstance, nextTick, onMounted, ref, type ComputedRef, type ObjectDirective } from 'vue'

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

/**
 * 按著 Ctrl、⌘ 或 Alt 的是瀏覽器、系統的快捷鍵：上一頁、列印、全選、複製、放大網頁、切換分頁、回到頁首
 *
 * 只看 event.key 的話，Ctrl+A 會被當成 a、Alt+← 會被當成 ←：不只瀏覽器的功能沒有反應，還會改到資料。
 * 用方向鍵、字母、數字、＋－ 操作的元件，最前面先放行（tests/shared/shortcutRules.spec.ts 會檢查）
 */
export function isShortcut(event: Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'altKey'>): boolean {
  return event.ctrlKey || event.metaKey || event.altKey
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
  /** 綁的內容 */
  bound: unknown
  /** 已經收下的內容 */
  seen: string
  composing: boolean
  /** 打了還沒送出 */
  typing: boolean
  /** 這次打字之前綁的內容 */
  before: unknown
  /** 離開時照外面收下的顯示 */
  follows: boolean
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
    const state: State = { bound: undefined, seen: '', composing: false, typing: false, before: undefined, follows: false }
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
        else {
          state.seen = el.value
          state.before = state.bound
        }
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
  beforeMount(el, { value, modifiers }, { props }) {
    el.value = text(value)
    const state = STATE.get(el)
    if (!state) return
    state.bound = value
    state.seen = el.value
    // 以下要排在元件自己的 @input、@change 後面，不能在 created 掛（原因見 controlled.ts 開頭）
    // 離開才送的：自己有接 @change 才算問過外面；接在外層、或離開時（@blur）才送的，這時還沒輪到它
    state.follows = !!modifiers.lazy && !!props?.onChange
    // 邊打邊送的：打了字、綁的跟著變過，才算有在收。只拿來當一開始的內容、另外記著等按儲存的，打的字要留著
    if (!modifiers.lazy)
      el.addEventListener('input', () => void nextTick(() => (state.follows ||= state.bound !== state.before)))
    // 外面沒收下時值沒變、不會重畫，要自己改回去
    el.addEventListener('change', () =>
      void nextTick(() => {
        if (!state.follows || state.composing) return
        const next = text(state.bound)
        // 數字欄位打了不是數字的（1e、-），讀出來是空的，畫面上還看得到打的
        if (next === '' ? el.value === '' && !el.validity?.badInput : el.value === next || sameNumber(el, state.bound)) return
        write(el, next, el.ownerDocument.activeElement === el)
        state.seen = el.value
      })
    )
  },
  beforeUpdate(el, { value, oldValue, modifiers }) {
    const state = STATE.get(el)
    if (state) state.bound = value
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

/**
 * 編號、代碼、搜尋字：手機鍵盤打什麼就是什麼，不自動改（ChptInput 加 `code` 就好）
 *
 * 沒寫的話 iPhone 會把第一個字母改成大寫、把不認得的字換成字典裡的（smt → set），" 和 -- 換成 “ ” 和 —；
 * 多半是按空白、點到別的地方才換，打的人不會發現。Android 會換字、記住打過的
 */
export const AS_TYPED = { autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' } as const

/**
 * 元件外面接了 @keydown、@enter（多半是按 Enter 查詢、新增）：`:enterkeyhint="enterHint()"`
 *
 * 沒寫 enterkeyhint 時，後面還有別的輸入框的話，Android 的鍵盤把 Enter 換成「下一個」，按了只跳到下一格，
 * 收不到 keydown。沒接的不寫：填表單時「下一個」才方便
 */
export function useEnterHint(): () => 'enter' | undefined {
  const instance = getCurrentInstance()
  return () => (Object.keys(instance?.vnode.props ?? {}).some((name) => /^on(?:Key(?:down|up|press)|Enter)/.test(name)) ? 'enter' : undefined)
}

/**
 * 打數字用哪一種鍵盤：整數 numeric、有小數 decimal
 *
 * 可以是負的時候：iPhone 的數字鍵盤沒有負號，只能用一般的；Android 的 decimal 沒有、numeric 有
 */
export function useNumberKeyboard(needs: () => { negative: boolean; decimal: boolean }): ComputedRef<'numeric' | 'decimal' | 'text'> {
  // 裝上之後才看是哪一種手機：伺服器端不知道，兩邊畫的才一樣
  const phone = ref('')
  onMounted(() => (phone.value = /iphone|android/i.exec(navigator.userAgent)?.[0].toLowerCase() ?? ''))
  return computed(() => {
    const { negative, decimal } = needs()
    if (negative && phone.value === 'iphone') return 'text'
    if (negative && phone.value === 'android') return 'numeric'
    return decimal ? 'decimal' : 'numeric'
  })
}

/** 中文鍵盤打的數字：全形的（１２．５、－５）、句號當小數點（12。5） */
export const plainNumber = (text: string): string => text.normalize('NFKC').replace(/\u3002/g, '.').replace(/[\u2212\u2013\u2014]/g, '-')
