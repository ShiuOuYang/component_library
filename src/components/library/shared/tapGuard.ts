/**
 * v-tap-guard — 連點兩下，第二下不會按到剛換上來的東西
 *
 * 「上鎖」按下去，同一個位置就換成「解鎖」；刪掉一筆之後清單往上補，手指底下變成別人的那一筆；
 * 按「刪除」跳出來的確認視窗，「確定」剛好在手指底下。戴著手套多碰了一下，第二下就按到了，
 * 而且畫面一閃就過，看不出來。
 *
 * 第一下放開之後 0.3 秒內又按在同一個地方，而剛才按的那一個已經不在那裡：
 * 還來不及看到換成什麼，不是要按它，這一下不算（不會按到、不會勾選，也不會跳出螢幕鍵盤）。
 *
 * - 一直按同一顆（＋、－、下一頁）、很快地按旁邊的另一顆（數字鍵盤）照常
 * - 用滑鼠時要是連點兩下（系統設定的速度）才算
 * - 鍵盤、掃描槍、程式送的（element.click()、單元測試）不受影響；鍵盤連著按由 useKeepFocus 處理
 *
 * 呼叫 useKeepFocus 的元件、ChptButton 與組件庫的對話框已經有了，自己寫的才要加：
 *
 * ```html
 * <ul v-tap-guard> … </ul>                      裡面的按鈕按了會不見、會換位置
 * <button v-tap-guard.text>開始</button>         還是同一顆，字變了（開始 → 停止、清空 → 再按一次清空）也算換掉
 * <button v-tap-guard="false">✕</button>        本來就會連著按：一個接一個關掉的標籤
 * ```
 */
import type { DirectiveBinding, ObjectDirective } from 'vue'

/** 放開到下一次按下，比這短（毫秒）的來不及看到畫面變了 */
const QUICK = 300
/** 連點的兩下大約差多少（px）以內 */
const NEAR = 40
/** 手指按得到的範圍比看起來的大（touch-target） */
const SLOP = 12

/** 按得到的東西；點在裡面的圖示、文字上也算它 */
const CONTROL = `a[href], button, label, input, select, textarea, summary, ${['button', 'link', 'option', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'tab', 'radio', 'checkbox', 'switch', 'treeitem']
  .map((role) => `[role="${role}"]`)
  .join(', ')}`

/** on：換成別的就算；text：同一個的字變了也算；off：不管 */
type Guard = 'on' | 'text' | 'off'

const guards = new WeakMap<Element, Guard>()
/** useKeepFocus 的範圍；同一個元素上寫了 v-tap-guard 時以它為準 */
const scopes = new WeakSet<Element>()
const watched = new WeakSet<Document>()

/** 離自己最近的那一層怎麼說；都沒有是 undefined */
function guardOf(el: Element): Guard | undefined {
  for (let node: Element | null = el; node; node = node.parentElement) {
    const guard = guards.get(node) ?? (scopes.has(node) ? 'on' : undefined)
    if (guard) return guard
  }
  return undefined
}

/** 按鈕上的字；數字不算（完成第 3 件 → 完成第 4 件） */
const textOf = (el: Element): string => `${el.getAttribute('aria-label') ?? ''}|${el.textContent ?? ''}`.replace(/[\d\s]+/g, '')

/** 上一次點到的東西，點之前的樣子 */
interface Tap {
  on: Element
  control: boolean
  guard: Guard | undefined
  text: string
  box: DOMRect
  /** 按的位置 */
  x: number
  y: number
  /** 那一個自己的一點 */
  own: [x: number, y: number]
  at: number
}

/** 這一點上面看得到的是不是 el。測試用的假瀏覽器沒有 elementFromPoint，當作看得到 */
function shows(el: Element, x: number, y: number): boolean {
  const doc = el.ownerDocument
  return typeof doc.elementFromPoint !== 'function' || el.contains(doc.elementFromPoint(x, y))
}

/** 手指比較粗，瀏覽器會找附近的按鈕：按的位置不一定在它上面，換成它邊上最近的一點 */
function pointOn(el: Element, { left, right, top, bottom }: DOMRect, x: number, y: number): [number, number] {
  if (shows(el, x, y)) return [x, y]
  return [Math.max(left + 1, Math.min(right - 1, x)), Math.max(top + 1, Math.min(bottom - 1, y))]
}

/** 剛才按的那一個還在原處嗎：不見了、移走了、被蓋住了都不算 */
const isStill = ({ on, own }: Tap): boolean => on.isConnected && shows(on, ...own)

/** 按下去的這一次 */
interface Press {
  mouse: boolean
  /** 不算的那一下 */
  extra: boolean
}

interface TapWatch {
  down: (event: PointerEvent) => void
  mousedown: (event: MouseEvent) => void
  click: (event: MouseEvent) => void
  dblclick: (event: MouseEvent) => void
}

/** 記住上一下，擋掉不算的那一下；分開來是為了測試 */
export function createTapWatch(): TapWatch {
  let last: Tap | null = null
  /** 還沒按過、已經算過的是 null */
  let pressed: Press | null = null
  let blocked = false

  function isExtra(tap: Tap, { target, clientX: x, clientY: y, timeStamp }: PointerEvent): boolean {
    if (timeStamp - tap.at >= QUICK || !(target instanceof Element)) return false
    const { left, right, top, bottom } = tap.box
    if (Math.hypot(x - tap.x, y - tap.y) > NEAR) return false
    if (x < left - SLOP || x > right + SLOP || y < top - SLOP || y > bottom + SLOP) return false
    // 還是同一個：可能被上面多出來的一行訊息往下推了一點
    if (tap.on.contains(target)) return tap.guard === 'text' && textOf(tap.on) !== tap.text
    if (isStill(tap)) return false
    // 圖表上的點、表格的一格重畫了：不是按鈕換成別的
    if (!tap.control && !target.closest(CONTROL)) return false
    const guard = guardOf(target)
    // 一個接一個關掉標籤
    if (tap.guard === 'off' && guard === 'off') return false
    return [tap.guard, guard].some((side) => side === 'on' || side === 'text')
  }

  function down(event: PointerEvent): void {
    // 程式送的、第二根手指
    if (!event.isTrusted || !event.isPrimary) return
    pressed = { mouse: event.pointerType === 'mouse', extra: last !== null && isExtra(last, event) }
    // 按下去就有反應的（滑桿、拖曳）也不要動；滑鼠要等 mousedown 才知道是不是連點
    if (pressed.extra && !pressed.mouse) event.stopImmediatePropagation()
  }

  /** 按下去時焦點就移過去了：不算的話不要移，手機上會跳出螢幕鍵盤 */
  function mousedown(event: MouseEvent): void {
    if (!pressed?.extra) return
    // 滑鼠的 detail 是連點的第幾下；一下一下按的（自動化測試也是）每次都是 1
    if (pressed.mouse && event.detail < 2) pressed.extra = false
    else event.preventDefault()
  }

  function click(event: MouseEvent): void {
    // 程式送的、鍵盤
    if (!event.isTrusted || !event.detail) return
    const press = pressed
    pressed = null
    const { target, clientX: x, clientY: y, timeStamp: at } = event
    // 沒有按下就來的：點 label 時瀏覽器替裡面的勾選框補的那一下
    if (!press || !(target instanceof Element)) return
    blocked = false
    if (last && press.extra) {
      // 一直點：全部不算，停下來看過再說
      last.at = at
      blocked = true
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    const control = target.closest(CONTROL)
    const on = control ?? target
    const guard = guardOf(on)
    const box = on.getBoundingClientRect()
    last = { on, control: control !== null, guard, text: guard === 'text' ? textOf(on) : '', box, x, y, own: pointOn(on, box, x, y), at }
  }

  /** 不算的那一下，瀏覽器還是會當成點兩下（點兩下編輯） */
  function dblclick(event: MouseEvent): void {
    if (blocked) event.stopImmediatePropagation()
  }

  return { down, mousedown, click, dblclick }
}

function listen(doc: Document): void {
  if (watched.has(doc)) return
  watched.add(doc)
  const watch = createTapWatch()
  // capture：在所有元件的處理函式之前
  doc.addEventListener('pointerdown', watch.down, { capture: true, passive: true })
  doc.addEventListener('mousedown', watch.mousedown, true)
  doc.addEventListener('click', watch.click, true)
  doc.addEventListener('dblclick', watch.dblclick, true)
}

/** 裡面的按鈕按了會不見、會換位置；useKeepFocus 用的 */
export function guardTaps(el: Element): void {
  scopes.add(el)
  listen(el.ownerDocument)
}

function apply(el: Element, { value, modifiers }: DirectiveBinding<boolean | undefined, 'text'>): void {
  guards.set(el, value === false ? 'off' : modifiers.text ? 'text' : 'on')
}

export const vTapGuard: ObjectDirective<HTMLElement, boolean | undefined, 'text'> = {
  created(el, binding) {
    apply(el, binding)
    listen(el.ownerDocument)
  },
  updated: apply,
  getSSRProps: () => ({}),
}
