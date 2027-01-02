/**
 * 瀏覽器的「最上層」（top layer）
 *
 * `popover` 打開的元素、全螢幕的元素、`<dialog>` 都畫在整頁的最上面：外面再多層 `overflow`、`z-index`、`transform`
 * 都切不到、也蓋不到。元素留在原來的地方，焦點、事件、`contains()` 都不變——不像 Teleport 要另外處理。
 *
 * 反過來，沒進最上層的東西 `z-index` 再大也在它後面。所以：
 * - 跟著按鈕的面板用 `v-stay-in-view`，會被切掉時才進來
 * - 放在 `<body>` 最外層的（對話框、訊息、提示）加 `v-top-layer`，已經有東西在最上層時跟著進來
 *
 * 樣式見 styles/library.css 的 `[data-top-layer]`；舊瀏覽器沒有 `showPopover` 時照原來的 `z-index`。
 */
import type { Directive } from 'vue'
import { getFullscreenElement } from './useFullscreen'

/** 進了最上層的，後面的蓋在上面 */
let raised: HTMLElement[] = []

/** 加了 v-top-layer 的 */
const layers = new WeakSet<HTMLElement>()

export const canRaise = (): boolean => typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function'

/** 還在最上層：元素在頁面上換位置（表格重新排序）時，瀏覽器會把它收走 */
export const isRaised = (el: HTMLElement): boolean => el.hasAttribute('data-top-layer') && el.matches(':popover-open')

/** 放到最上層的最上面；已經在的話移到最上面 */
export function raise(el: HTMLElement): boolean {
  if (!canRaise() || !el.isConnected) return false
  if (isRaised(el)) el.hidePopover()
  el.setAttribute('popover', 'manual')
  el.setAttribute('data-top-layer', '')
  el.showPopover()
  raised = [...raised.filter((other) => other !== el && other.isConnected), el]
  return isRaised(el)
}

/** 回到原來的地方 */
export function lower(el: HTMLElement): void {
  if (!el.hasAttribute('data-top-layer')) return
  if (isRaised(el)) el.hidePopover()
  el.removeAttribute('popover')
  el.removeAttribute('data-top-layer')
  raised = raised.filter((other) => other !== el && other.isConnected)
}

/**
 * 正在收起來（淡出的動畫還沒播完）：馬上就不見，不用為了蓋過它而進來。
 * 最常見的是表格裡的「更多」選單，按下「編輯」時選單正在淡出、對話框正要打開
 */
export function leave(el: HTMLElement): void {
  if (el.hasAttribute('data-top-layer')) el.setAttribute('data-top-layer', 'leaving')
}

/** 最上層有東西會蓋住它：自己裡面的、包著自己的、正在收起來的不算 */
function isBehind(el: HTMLElement): boolean {
  const others = [...document.querySelectorAll<HTMLElement>(':popover-open, :modal, :fullscreen')]
  const own = raised.indexOf(el)
  return others.some(
    (other) => other.dataset.topLayer !== 'leaving' && !el.contains(other) && !other.contains(el) && (own < 0 || raised.indexOf(other) > own)
  )
}

const rise = (el: HTMLElement): void => {
  if (canRaise() && isBehind(el)) raise(el)
}

/** 進出全螢幕之後：最上層的順序重新排過 */
export function renew(): void {
  const full = getFullscreenElement()
  for (const el of [...raised]) {
    // 全螢幕的元素比較晚進最上層，會蓋住在它裡面先打開的
    if (isRaised(el)) {
      if (full?.contains(el)) raise(el)
    } else if (layers.has(el)) {
      // 搬過家：被瀏覽器收走了，需要的話再進來一次
      lower(el)
      rise(el)
    }
  }
}

/**
 * v-top-layer — 放在 `<body>` 最外層的浮層，蓋得過已經在最上層的面板
 *
 * ```vue
 * <Teleport :to="target"> <!-- const target = useOverlayTarget() -->
 *   <div v-if="open" v-top-layer class="fixed inset-0 z-modal">…</div>
 * </Teleport>
 * ```
 *
 * 出現時看一次：最上層沒有別的東西就什麼都不做，照 `z-index`。一直留在頁面上的（訊息區）給一個值，
 * 值變了就再看一次；給 `false` 是「現在沒有東西要顯示」，會離開最上層。
 */
export const vTopLayer: Directive<HTMLElement, unknown> = {
  mounted(el, { value }) {
    layers.add(el)
    if (value !== false) rise(el)
  },
  updated(el, { value, oldValue }) {
    if (value === oldValue) return
    if (value === false) lower(el)
    else rise(el)
  },
  beforeUnmount: leave,
}
