import { getCurrentInstance, nextTick, onBeforeUnmount, onBeforeUpdate, onMounted, onUpdated, type ComponentInternalInstance } from 'vue'
import { FOCUSABLE, isVisible } from './focusable'
import { classifyKeystrokes, isCharacterKey, isEditableTarget } from './scanDetector'
import { guardTaps } from './tapGuard'
import { isListeningForScans } from './useScanListener'
import { isImeKey, isShortcut } from './typing'

/**
 * useKeepFocus — 用鍵盤操作時，焦點不會不見
 *
 * 「刪除」「清除選取」「開始」這類按鈕，按下去之後自己就不見了。瀏覽器會把焦點丟掉：
 * 看不出現在在哪裡，螢幕閱讀器回到頁首，在外層聽按鍵的（Esc 取消、方向鍵）也收不到。
 *
 * - 按了之後不見了：焦點交給原本位置上的那一個。換成別的按鈕就是它，刪掉一列是下一列的同一顆，
 *   刪的是最後一列就往前一個；整塊換掉時是新內容的第一個。還在載入的（aria-busy）等好了再交；
 *   裡面已經沒有可以按的了，就停在元件上，接著按 Tab 從這裡往後走
 * - 從選單、確認視窗按的也一樣：關掉後焦點回到開啟它的按鈕，那一列接著不見了就交給下一列
 * - 順序變了（排序、上移下移）：焦點還在同一個項目
 * - 沒有按、資料更新時自己不見了：停在原本的位置（下一列；選單、工具列是整個選單），方向鍵、Tab 從這裡接著走。
 *   不放在按得下去的東西上，剛好按下去的 Enter 才不會按到別的一筆
 *
 * 只在用鍵盤按的時候做：手機上不會因此跳出螢幕鍵盤，用滑鼠的人按空白鍵捲頁面時也不會按到東西。
 * 剛交過去的 0.4 秒內，按著不放或連著按的 Enter、空白鍵不算，不會連下一列一起刪掉；
 * 用手指、滑鼠連點兩下的也一樣，見 v-tap-guard。
 * 元件自己接著移動焦點（移到輸入框、還給開啟的按鈕）時以它為準。
 *
 * 掃描槍也是鍵盤，但不是有人在用鍵盤操作：掃描送的 Enter 不算按下，也不會按到剛交過去的按鈕。
 * 全頁都在等掃描（useScanListener）時不交給輸入框，不然下一筆會打進數量裡。
 *
 * ```ts
 * useKeepFocus()                                  // 整個元件
 * useKeepFocus(() => tabList.value)               // 只管自己的這一塊：裡面有別人的內容，或是傳送到別處的面板
 * useKeepFocus(undefined, { siblings: true })     // 按了之後整個元件不見的（標籤的 ✕）：交給旁邊另一個同樣的
 * useKeepFocus(() => region.value, { back: true }) // 裡面都關掉了（通知）：回到進來之前的那一個
 * ```
 */

export interface KeepFocusOptions {
  /** 整個元件不見了時，交給同一個容器裡同一種的下一個（一排標籤、一疊提示）；沒有了就回到進來之前的那一個 */
  siblings?: boolean
  /** 裡面都沒有了時，回到進來之前的那一個 */
  back?: boolean
  /** 搬動時中間的 blur、focus 不讓元件裡面的知道，見 holdFocus */
  quiet?: boolean
}

/** 裡面的一層，與可以聚焦的在 order 裡是第幾個到第幾個 */
interface Box {
  box: Element
  start: number
  end: number
}

interface Held {
  el: HTMLElement
  scope: Element
  part: Part
  pressed: Place | null
}

/** 用鍵盤按下去那一刻的樣子；boxes 由近到遠，at 是自己排第幾個 */
interface Place {
  order: Element[]
  at: number
  boxes: Box[]
  /** 按之前就有的，包括停用的 */
  known: Set<Element>
  /** 按之前就在載入的，跟這一次無關 */
  busy: Set<Element>
}

const CONTROLS = 'a, button, input, select, textarea, summary, [tabindex], [contenteditable]'

/** 正在載入的一塊；按鈕、輸入框自己也會標 aria-busy，不算 */
const BUSY = '[aria-busy="true"]:not(button, input, [role="combobox"])'

interface Part {
  /** 這個範圍現在是哪一個元素（根節點換掉時會變） */
  now: () => Element | null
  siblings: boolean
  back: boolean
  /** 焦點是從哪裡進來的 */
  from: HTMLElement | null
}

/** 有哪些範圍。元件的根節點可能就是裡面另一個元件的，同一個元素會有好幾個，外層的在後面 */
const scopes = new WeakMap<Element, Set<Part>>()
let held: Held | null = null
let observer: MutationObserver | null = null
/** 最後一次是用鍵盤，不是滑鼠或手指 */
let byKey = true
/** 按了會做事的鍵之後還沒有別的操作：這時候焦點換了地方是程式移的，不是自己走過去的 */
let acted = false

/** 按了會做事的鍵 */
const ACT = new Set(['Enter', ' ', 'Delete', 'Backspace', 'Escape'])
/** 交過去之後，這段時間內接著按的不算（毫秒） */
const SETTLE = 400
/** 隔這麼久（毫秒）的兩個字不是同一次掃描打的；掃描槍中間偶爾會頓一下 */
const SCAN_GAP = 150

/** 剛才打的字是什麼時候打的；掃描槍一個字接一個字打得很快，最後送 Enter */
let typed: number[] = []
/** 正在處理的這一鍵是掃描槍送的結尾 */
let scanned = false

/** 是在打字（包括掃描槍）；結尾鍵會更新 scanned */
function isTyping(event: KeyboardEvent): boolean {
  const now = performance.now()
  const soon = typed.length > 0 && now - typed[typed.length - 1] <= SCAN_GAP
  scanned = false
  if (isCharacterKey(event) && (event.key !== ' ' || soon)) {
    typed = soon ? [...typed, now] : [now]
    return true
  }
  scanned = soon && classifyKeystrokes([...typed, now]) === 'scanner'
  typed = []
  return scanned
}

function nowhere(): boolean {
  const el = document.activeElement
  return !el || el === document.body || el === document.documentElement
}

/** 打字的地方：空白鍵、Delete 是在改字 */
function isAct(event: KeyboardEvent): boolean {
  if (!ACT.has(event.key) || isImeKey(event)) return false
  return event.key === 'Enter' || event.key === 'Escape' || !isEditableTarget(event.target)
}

/** 用方向鍵在裡面移動的：停在它身上就能接著按 */
const WIDGETS = ['menu', 'menubar', 'listbox', 'tree', 'tablist', 'toolbar', 'radiogroup', 'grid', 'treegrid'].map((role) => `[role="${role}"]`).join()

const usable = (box: Element): HTMLElement[] =>
  [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getAttribute('aria-disabled') !== 'true')

const canTake = (el: HTMLElement): boolean => isVisible(el, document.body) && !(isEditableTarget(el) && isListeningForScans())

function release(): void {
  held = null
  observer?.disconnect()
}

/** 整個元件會不見的：連外面那一層一起看 */
const areaOf = ({ scope, part }: Held): Element => (part.siblings && scope.parentElement) || scope

function placeOf(mine: Held): Place {
  const { el } = mine
  const scope = areaOf(mine)
  const order: Element[] = usable(scope)
  let at = order.indexOf(el)
  // 用程式聚焦的（tabindex="-1"）不在裡面：看它前面有幾個
  if (at < 0) at = order.filter((other) => el.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_PRECEDING).length
  const boxes: Box[] = []
  let start = at
  let end = at
  for (let box = el === scope ? null : el.parentElement; box; box = box === scope ? null : box.parentElement) {
    while (start > 0 && box.contains(order[start - 1])) start--
    while (end < order.length && box.contains(order[end])) end++
    boxes.push({ box, start, end })
  }
  return { order, at, boxes, known: new Set(scope.querySelectorAll(CONTROLS)), busy: new Set(scope.querySelectorAll(BUSY)) }
}

function press(): void {
  if (!held) return
  held.pressed = placeOf(held)
  watch(held)
}

function watch(mine: Held): void {
  const area = areaOf(mine)
  observer ??= new MutationObserver(check)
  // 根節點也可能整個換掉：看外面那一層
  observer.observe(area.parentNode ?? area, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy'] })
}

/** 這一次更新拿掉的裡面有 node */
const tookOut = ({ removedNodes }: MutationRecord, node: Node): boolean => [...removedNodes].some((gone) => gone.contains(node))

/** 畫面更新了：有焦點的那一個不見了、搬了位置嗎 */
function check(records: MutationRecord[]): void {
  const mine = held
  if (!mine) return
  const { el, pressed, part } = mine
  if (el.isConnected) {
    // 搬了位置：瀏覽器當成拿掉再放回來，焦點就掉了
    if (nowhere() && records.some((record) => tookOut(record, el))) el.focus({ preventScroll: true })
    return
  }
  if (!pressed && (!byKey || scanned)) return
  const spot = pressed ? null : spotOf(el, records)
  // 元件自己在 nextTick 移動焦點的先做
  void nextTick(() => {
    if (held !== mine || el.isConnected) return
    const next = pressed && nowhere() ? successor(mine) : null
    if (next === undefined) return
    release()
    if (next) handOver(next, part.from)
    else if (nowhere()) (pressed ? stay : park)(mine, spot)
  })
}

/** 焦點放在本來不能聚焦的上面；離開後恢復原狀。可能很遠：不捲過去 */
function land(box: Element | null): void {
  if (!(box instanceof HTMLElement) || !box.isConnected) return
  if (!box.hasAttribute('tabindex')) {
    box.setAttribute('tabindex', '-1')
    box.addEventListener('blur', () => box.removeAttribute('tabindex'), { once: true })
  }
  box.focus({ preventScroll: true })
}

const MOVES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

/** 停在整個選單上。方向鍵掛在每一項上的，容器自己收不到：按了就走到現在停得住的那一項 */
function landOn(widget: HTMLElement): void {
  const onKey = (event: KeyboardEvent) => {
    if (event.target !== widget || event.defaultPrevented || !MOVES.has(event.key) || isShortcut(event)) return
    const items = usable(widget).filter(canTake)
    const item = items.find((el) => el.tabIndex === 0 && el.hasAttribute('tabindex')) ?? items[0]
    if (!item) return
    event.preventDefault()
    item.focus()
  }
  land(widget)
  if (document.activeElement !== widget) return
  // 掛在最外面：元件自己處理的先做
  document.addEventListener('keydown', onKey)
  widget.addEventListener('blur', () => document.removeEventListener('keydown', onKey), { once: true })
}

/** 沒有可以交的了 */
function stay({ scope, part: { now, back, from } }: Held): void {
  if (!back) land(scope.isConnected ? scope : now())
  else if (from?.isConnected) from.focus({ preventScroll: true })
}

/** 原本的位置：還在的那一層，與它旁邊的（先後面再前面） */
interface Spot {
  box: Element
  near: HTMLElement[]
}

/** el 被拿掉之前在哪裡 */
function spotOf(el: Element, records: MutationRecord[]): Spot | null {
  let node: Node = el
  let record: MutationRecord | undefined
  // 連外面那一層一起不見的，往外找到還在的；外層一定比較晚拿掉
  for (let rest = records; !node.isConnected; node = record.target) {
    const i = rest.findIndex((one) => tookOut(one, node))
    if (i < 0) return null
    record = rest[i]
    rest = rest.slice(i + 1)
  }
  const box = node as Element
  /** 旁邊的也一起不見了，就再過去一個 */
  const beside = (side: 'nextSibling' | 'previousSibling'): HTMLElement | null => {
    let at: Node | null | undefined = record?.[side]
    while (at && (at.parentNode !== box || !(at instanceof HTMLElement))) {
      const gone: Node = at
      at = gone.parentNode === box ? gone[side] : records.find(({ removedNodes }) => [...removedNodes].includes(gone as ChildNode))?.[side]
    }
    return at ?? null
  }
  return { box, near: [beside('nextSibling'), beside('previousSibling')].filter((one) => one !== null) }
}

/** 沒有按、自己不見了：停在原本的位置，不放在按得下去的東西上 */
function park(mine: Held, spot: Spot | null): void {
  const { scope, part } = mine
  // 一排標籤裡的一個：裡面跟外面都不是它的了
  if (part.siblings && !scope.isConnected) return
  if (!spot || !scope.contains(spot.box)) return stay(mine)
  const widget = spot.box.closest(WIDGETS)
  const row = spot.near.find((el) => !el.matches(CONTROLS) && isVisible(el, document.body))
  if (widget instanceof HTMLElement && scope.contains(widget)) landOn(widget)
  else if (row || !part.back) land(row ?? spot.box)
  else stay(mine)
}

/** @param from 焦點原本是從哪裡進來的；接手的（下一個標籤）沒有自己的，一起交過去 */
function handOver(el: HTMLElement, from: HTMLElement | null): void {
  el.focus()
  if (held?.el === el && !held.scope.contains(from)) held.part.from ??= from
  settle(el)
}

type Alike = (a: Element, b: Element) => boolean
/** 樣式與 data-* 屬性（data-edit、data-remove）；每一列唸出來的名稱可能不一樣（刪除 WO-01、刪除 WO-02） */
const kindOf = (el: Element): string => [el.tagName, el.getAttribute('class'), ...el.getAttributeNames().filter((name) => name.startsWith('data-')).sort()].join('|')
const nameOf = (el: Element): string | null => el.getAttribute('aria-label') || el.textContent
const sameKind: Alike = (a, b) => kindOf(a) === kindOf(b)
const sameName: Alike = (a, b) => nameOf(a) === nameOf(b) && sameKind(a, b)

/** list 裡跟 gone 一樣的那一個；有好幾個時看前面（before）有幾個，沒有那麼多就最後一個 */
function likeIn(list: HTMLElement[], gone: Element, before: Element[], alike: Alike): HTMLElement | undefined {
  const like = list.filter((el) => alike(el, gone))
  return like[Math.min(before.filter((el) => alike(el, gone)).length, like.length - 1)]
}

/** 原本的位置上是新的內容：還是同一顆（換下一筆、重新載入的清單）就是它，不是的話從頭開始 */
function inFresh(fresh: HTMLElement[], old: Element[], at: number): HTMLElement {
  const gone = old[at]
  if (!gone) return fresh[0]
  if (fresh[at] && sameName(fresh[at], gone)) return fresh[at]
  // 少了一大半：換成別的內容了
  if (fresh.length * 2 < old.length) return fresh[0]
  // 一列一列的（同一種不只一個，而且前面那個也是同一種）：第幾列還是第幾列
  const many = (test: (el: Element, i: number) => boolean) => old.filter(test).length > 1
  const inRows = (el: Element, i: number) => sameKind(el, gone) && (i && at ? sameKind(old[i - 1], old[at - 1]) : i === at)
  const alike = many((el) => sameName(el, gone)) ? sameName : many(inRows) ? sameKind : null
  return (alike && likeIn(fresh, gone, old.slice(0, at), alike)) || fresh[0]
}

/** 少了一列：隔壁那一列（near，先下一列再上一列）的同一顆。每一列的按鈕不一定一樣多，不能只看是第幾個 */
function inRow(near: (Element | undefined)[], list: Element, lost: Box, { order, at }: Place, gone: Element): HTMLElement | undefined {
  const rows = near.map((el) => {
    let row = el
    while (row && row.parentElement !== list) row = row.parentElement ?? undefined
    return row
  })
  const before = order.slice(lost.start, at)
  for (const alike of [sameName, sameKind])
    for (const row of rows) {
      if (!row || (alike === sameKind && row.tagName !== lost.box.tagName)) continue
      const like = likeIn(usable(row).filter(canTake), gone, before, alike)
      if (like) return like
    }
  return undefined
}

const follows = (el: Element, other: Element): boolean => !!(other.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)

/** 裡面的 lost 不見了，area 還在：交給 area 裡的誰 */
function takeOver(lost: Box, area: Box, place: Place, gone: Element): HTMLElement | undefined {
  const { order, at, known } = place
  const now = usable(area.box)
  // 前後還在的；中間的一起不見了
  let { start, end } = lost
  while (start > area.start && !area.box.contains(order[start - 1])) start--
  while (end < area.end && !area.box.contains(order[end])) end++
  const prev = start > area.start ? order[start - 1] : undefined
  const next = end < area.end ? order[end] : undefined
  const rest = prev ? now.filter((el) => follows(el, prev)) : now
  if (end - start > 1 || lost.box !== gone) {
    const fresh = rest.filter((el) => !known.has(el) && !(next && follows(el, next)) && canTake(el))
    if (fresh.length) return inFresh(fresh, order.slice(start, end), at - start)
  }
  if (lost.box !== gone) {
    const like = inRow([next, prev], area.box, lost, place, gone)
    if (like) return like
  }
  return rest.find(canTake) ?? now.slice(0, now.length - rest.length).reverse().find(canTake)
}

/** 交給誰；undefined 是還在載入，再等一下 */
function successor({ el: gone, scope, part, pressed }: Held): HTMLElement | null | undefined {
  const { order, at, boxes, busy } = pressed!
  if (part.siblings && !scope.isConnected) return likeIn(usable(boxes[boxes.length - 1].box).filter(canTake), gone, order.slice(0, at), sameKind) ?? null
  let lost: Box = { box: gone, start: at, end: order[at] === gone ? at + 1 : at }
  let areas = boxes
  if (!scope.isConnected) {
    // 根節點整個換掉了（填完的表單變成結果）；元件自己也不在了就不管
    lost = { box: scope, start: 0, end: order.length }
    areas = [{ ...lost, box: part.now() ?? scope }]
  }
  for (const area of areas) {
    if (area.box.isConnected) {
      if ([area.box.closest(BUSY), ...area.box.querySelectorAll(BUSY)].some((el) => el && !busy.has(el))) return undefined
      const next = takeOver(lost, area, pressed!, gone)
      if (next) return next
    }
    lost = area
  }
  return null
}

/** 剛交過去的那一個：按著不放、連著按的先不算；掃描槍送的 Enter 也不算 */
function settle(el: HTMLElement): void {
  let until = performance.now() + SETTLE
  const onKey = (event: KeyboardEvent) => {
    const now = performance.now()
    // 按鈕上打字沒有作用，是掃描槍打的：繼續等它的 Enter
    if (event.target === el && typed.length && !isEditableTarget(el)) return
    const pressing = event.key === 'Enter' || event.key === ' '
    if (event.target !== el || !pressing || (!event.repeat && now > until && !scanned)) {
      document.removeEventListener('keydown', onKey, true)
      return
    }
    until = now + SETTLE
    event.preventDefault()
    event.stopPropagation()
  }
  document.addEventListener('keydown', onKey, true)
}

function onFocusIn(event: FocusEvent): void {
  const el = event.target
  if (held?.el === el) return
  release()
  if (!(el instanceof HTMLElement)) return
  // 一個包一個時以最外面的為準：裡面那個整個不見了，還有外面的可以交
  let scope: Element | null = null
  for (let node: Element | null = el; node; node = node.parentElement) if (scopes.has(node)) scope = node
  if (!scope) return
  const part = [...scopes.get(scope)!].pop()!
  const from = event.relatedTarget
  if (part.back && from instanceof HTMLElement && from !== document.body && !scope.contains(from)) part.from = from
  held = { el, scope, part, pressed: null }
  if (acted) press()
  else watch(held)
}

/** 自己離開的（點空白處、程式叫它離開），之後不見了就不關它的事 */
function onFocusOut(event: FocusEvent): void {
  const mine = held
  if (event.target !== mine?.el) return
  // 被拿掉、搬位置時也會有這個事件，等畫面更新完才分得出來
  queueMicrotask(() => {
    if (held === mine) check(observer?.takeRecords() ?? [])
    if (held === mine && mine.el.isConnected && document.activeElement !== mine.el) release()
  })
}

function onKeydown(event: KeyboardEvent): void {
  const typing = isTyping(event)
  // 按 Enter 打開的輸入框，開始打字、移動游標了：那一下已經做完，之後不見了跟它無關
  if (held?.pressed && event.target === held.el && isEditableTarget(held.el) && (typing || !isAct(event))) held.pressed = null
  if (typing) {
    acted = false
    return
  }
  byKey = true
  acted = isAct(event)
  if (!held) return
  if (event.target === held.el) {
    if (acted) press()
  }
  // 等的時候自己去了別的地方
  else if (!ACT.has(event.key) && nowhere()) release()
}

function onPointerdown(): void {
  byKey = acted = false
  if (held?.pressed) release()
}

/** 用鍵盤按按鈕、換選項；不經過 keydown 的（螢幕閱讀器）也算 */
function onAct(event: Event): void {
  if (!byKey) return
  acted = true
  if (held && event.target instanceof Node && held.el.contains(event.target)) press()
}

let listening = false
function listen(): void {
  if (listening) return
  listening = true
  document.addEventListener('focusin', onFocusIn, true)
  document.addEventListener('focusout', onFocusOut, true)
  document.addEventListener('keydown', onKeydown, true)
  document.addEventListener('pointerdown', onPointerdown, true)
  document.addEventListener('click', onAct, true)
  document.addEventListener('change', onAct, true)
}

/**
 * 打開對話框時呼叫，記住是從哪裡開的；關掉時呼叫回傳的函式，把焦點還回去。
 * 那一個已經不在了（在對話框裡確認刪除）就交給旁邊的
 */
export function markPlace(): () => void {
  const el = document.activeElement as HTMLElement | null
  const mine = held && held.el === el ? { ...held, pressed: placeOf(held) } : null
  return () => {
    if (el?.isConnected) {
      el.focus?.()
      // 按著「確定」不放：不要又打開一次
      if (acted) settle(el)
      return
    }
    if (!mine || !byKey) return
    const next = successor(mine)
    if (next) handOver(next, mine.part.from)
    else if (next === null) stay(mine)
    if (next !== undefined) return
    // 還在載入：等好了再交
    ;(document.activeElement as HTMLElement | null)?.blur()
    held = mine
    watch(mine)
  }
}

const EVENTS = ['blur', 'focusout', 'focus', 'focusin']

/**
 * 記住 root 裡面有焦點的那一個；搬動完後呼叫回傳的函式，把焦點放回去
 * @param quiet 中間的 blur、focus 不讓 root 裡面的知道
 */
export function holdFocus(root: Element | null, quiet = false): () => void {
  const el = document.activeElement as HTMLElement | null
  if (!root || !el || el === root || !root.contains(el)) return () => {}
  // 焦點是被移到別的元素上：照常通知
  const hush = (event: Event) => {
    const other = (event as FocusEvent).relatedTarget
    if (event.target === el && (!other || other === document.body)) event.stopPropagation()
  }
  if (quiet) for (const type of EVENTS) root.addEventListener(type, hush, true)
  return () => {
    // preventScroll：正在看的位置不能因此跳掉
    if (el.isConnected && document.activeElement === document.body) el.focus({ preventScroll: true })
    if (!quiet) return
    for (const type of EVENTS) root.removeEventListener(type, hush, true)
    // 真的不在了：補上剛才沒通知的那一次（Firefox、Safari 拿掉元素時本來就不會送）
    if (!el.isConnected) el.dispatchEvent(new FocusEvent('blur'))
  }
}

/** 元件的根節點；現在什麼都沒有畫（v-if）時是 null */
function rootOf(instance: ComponentInternalInstance | null): Element | null {
  const el = instance?.proxy?.$el as Node | null | undefined
  if (el instanceof Element) return el
  // 根節點前面有註解時（開發版會留著）是一個片段：el 是開頭的空文字節點，真正的在它後面
  const end = instance?.subTree?.anchor as Node | null | undefined
  const next = el instanceof Text && end ? el.nextElementSibling : null
  return next && next.compareDocumentPosition(end!) & Node.DOCUMENT_POSITION_FOLLOWING ? next : null
}

/** @param part 只管元件裡的這一塊；沒給時是整個元件 */
export function useKeepFocus(part?: () => Element | null | undefined, { siblings = false, back = siblings, quiet = false }: KeepFocusOptions = {}): void {
  const instance = getCurrentInstance()
  const now = (): Element | null => (part ? (part() ?? null) : rootOf(instance))
  const mine: Part = { now, siblings, back, from: null }
  let scope: Element | null = null
  const register = (el: Element | null) => {
    if (el === scope) return
    if (scope) {
      const parts = scopes.get(scope)!
      parts.delete(mine)
      if (!parts.size) scopes.delete(scope)
    }
    scope = el
    if (!el) return
    guardTaps(el)
    if (!scopes.has(el)) scopes.set(el, new Set())
    scopes.get(el)!.add(mine)
  }
  let restore = () => {}
  onMounted(() => {
    listen()
    register(now())
  })
  onBeforeUpdate(() => {
    restore = holdFocus(now(), quiet)
  })
  onUpdated(() => {
    restore()
    restore = () => {}
    register(now())
  })
  onBeforeUnmount(() => register(null))
}
