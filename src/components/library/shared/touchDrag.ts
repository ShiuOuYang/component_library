/**
 * 用手指拖東西：直接滑是捲動頁面，按住一下才是拿起來拖；拖到邊緣會自己捲
 *
 * 看板的卡片、清單的列、行事曆的格子，在手機上常常佔滿整個畫面。設 touch-action: none 的話，手指放在上面怎麼滑頁面都不動；
 * 不設的話，手指一動瀏覽器就改成捲動（送 pointercancel），根本拖不起來。所以照手機系統的習慣分開：
 * 滑過去是捲動，按住一下再動是拖曳。滑鼠照舊，按下去就能拖。
 *
 * 小小的把手（改欄寬、調整大小、拖曳用的六個點）不用按住：手指放上去就是要拖，設 touch-action: none 就好。
 */
import { nextTick, onBeforeUnmount, onMounted } from 'vue'

/** 手指按住這麼久（毫秒）才拿起來；比這短的是點一下 */
const HOLD = 250
/** 按住這麼久是長按：打開選單（跟 Android 差不多） */
const LONG = 500
/** 拿起來之前移動超過這麼多（px）就是要捲動 */
const SLIP = 10

/** 現在用手指按住的：長按打開選單時要一起放掉 */
const HELD = new Set<() => void>()

/** 手指、觸控筆：直接滑會捲動頁面的 */
export const isTouch = (event: PointerEvent): boolean => event.pointerType === 'touch' || event.pointerType === 'pen'

/** 放掉其他按住的東西（長按打開了選單，不是要拖） */
function dropHeld(keep: () => void): void {
  for (const drop of [...HELD]) if (drop !== keep) drop()
}

export interface TouchHold {
  /**
   * pointerdown 時呼叫。滑鼠回傳 false：現在就能拖。
   * 手指、觸控筆回傳 true：按住一下之後呼叫 lift；還沒拿起來就滑走、或長按打開了選單，呼叫 drop（這次不算）
   */
  press: (event: PointerEvent, lift: () => void, drop: () => void) => boolean
  /** pointermove 時先問：拿起來了沒 */
  ready: (event: PointerEvent) => boolean
  /** 不等了，現在就拿起來 */
  lift: () => void
  /** 放開、取消時呼叫 */
  release: () => void
}

/**
 * 按住才拖。能拖的元素用 touch-manipulation（照常捲動），並且 select-none（長按才不會選到文字）
 * @param root 元件最外層：觸控開始之前就要有擋得住捲動的監聽，iOS 才會照做
 * @param wait 按住多久（毫秒）
 */
export function useTouchHold(root: () => HTMLElement | null, wait = HOLD): TouchHold {
  let held: { x: number; y: number; up: boolean; target: EventTarget | null; run: () => void; drop: () => void } | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let watched: HTMLElement | null = null

  /** 拿起來之後，頁面不跟著手指捲 */
  function still(event: Event): void {
    if (held?.up && event.cancelable) event.preventDefault()
  }
  /** Android 長按會送 contextmenu。有人打開自己的選單就不拖了；沒有的話擋掉瀏覽器的選單，不然會中斷拖曳 */
  function onMenu(event: Event): void {
    if (event.defaultPrevented) held?.drop()
    else event.preventDefault()
  }

  function release(): void {
    if (!held) return
    clearTimeout(timer)
    held.target?.removeEventListener('touchmove', still)
    window.removeEventListener('contextmenu', onMenu)
    HELD.delete(held.drop)
    held = null
  }

  function lift(): void {
    if (!held || held.up) return
    clearTimeout(timer)
    held.up = true
    // 震一下表示拿起來了；使用者還沒碰過頁面時瀏覽器不准震
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(10)
    held.run()
  }

  function press(event: PointerEvent, run: () => void, drop: () => void): boolean {
    release()
    if (!isTouch(event)) return false
    held = { x: event.clientX, y: event.clientY, up: false, target: event.target, run, drop }
    // 拖到別欄時原本的元素會被移掉，之後的 touchmove 只送到那個元素，外層收不到：兩個地方都要擋
    held.target?.addEventListener('touchmove', still, { passive: false })
    window.addEventListener('contextmenu', onMenu)
    HELD.add(drop)
    timer = setTimeout(lift, wait)
    return true
  }

  function ready(event: PointerEvent): boolean {
    if (!held || held.up) return true
    if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > SLIP) held.drop()
    return false
  }

  onMounted(() => {
    watched = root()
    watched?.addEventListener('touchmove', still, { passive: false })
  })
  onBeforeUnmount(() => {
    release()
    watched?.removeEventListener('touchmove', still)
  })
  return { press, ready, lift, release }
}

export interface LongPress {
  /** pointerdown 時呼叫 */
  press: (event: PointerEvent) => void
  /** contextmenu 時先問：Android 的長按也會送。是手指長按的話這裡就處理好了，回傳 true */
  menu: (event: Event) => boolean
  /** 長按打開選單之後，放開手指時瀏覽器還可能送一次點擊：不算 */
  late: () => boolean
}

/**
 * 🔧 長按打開選單之後放開手指，瀏覽器會補一次滑鼠的按下、點擊給按到的那一個：
 *    底下的格子又被點了一下，選好的範圍不見，焦點也從選單跑掉。擋掉這一次的放開就不會送
 */
function muteUp(target: EventTarget | null): void {
  const done = (event: Event): void => {
    if (event.cancelable) event.preventDefault()
    target?.removeEventListener('touchend', done)
    target?.removeEventListener('touchcancel', done)
  }
  target?.addEventListener('touchend', done, { passive: false })
  target?.addEventListener('touchcancel', done)
}

/** 手指長按：iOS 不會送 contextmenu，要自己算時間 */
export function useLongPress(root: () => HTMLElement | null, run: (at: { x: number; y: number; target: Element | null }) => void): LongPress {
  const hold = useTouchHold(root, LONG)
  let id: number | null = null
  let quiet = 0

  function end(): void {
    hold.release()
    id = null
    if (quiet === Infinity) quiet = performance.now() + 400
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onEnd)
    window.removeEventListener('pointercancel', onEnd)
  }
  function onMove(event: PointerEvent): void {
    if (event.pointerId === id) hold.ready(event)
  }
  function onEnd(event: PointerEvent): void {
    if (event.pointerId === id) end()
  }

  function press(event: PointerEvent): void {
    end()
    quiet = 0
    // 第二根手指：是縮放，不是長按
    if (!isTouch(event) || event.isPrimary === false) return
    id = event.pointerId
    const at = { x: event.clientX, y: event.clientY, target: event.target instanceof Element ? event.target : null }
    hold.press(
      event,
      () => {
        quiet = Infinity
        if (event.pointerType === 'touch') muteUp(event.target)
        // 底下的卡片、列剛被拿起來：放回去
        dropHeld(end)
        // 🔧 按住的時候畫面更新，按到的那一個換掉了：看現在那裡是哪一個
        if (!at.target?.isConnected) {
          const now = document.elementFromPoint?.(at.x, at.y) ?? null
          at.target = root()?.contains(now) ? now : null
        }
        run(at)
      },
      end
    )
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
  }

  const late = () => performance.now() < quiet
  function menu(event: Event): boolean {
    if (id === null && !late()) return false
    event.preventDefault()
    hold.lift()
    return true
  }

  onBeforeUnmount(end)
  return { press, menu, late }
}

/** 離看得見的邊緣這麼近（px）時開始捲 */
const EDGE = 48
/** 貼著邊緣時最快的速度（px／毫秒）；捲動區比 ROOMY 小的話照比例慢下來，不然一下就捲過頭 */
const PACE = 0.7
const ROOMY = 500
/** 剛開始捲時慢一點，過這麼久（毫秒）才到最快：看板一欄一欄過去才不會衝過頭 */
const WARM = 1600

export interface EdgeScroll {
  /** 拖曳中每次移動時呼叫；捲動之後底下的東西換了位置，會用同一個事件再呼叫一次 again */
  track: <E extends MouseEvent>(event: E, again: (event: E) => void) => void
  /** 拖到一半資料更新了，底下的東西也換了位置：畫面更新後一樣再呼叫一次 */
  again: () => void
  /** 放開、取消時呼叫 */
  stop: () => void
}

export interface EdgeScrollOptions {
  /** 往哪些方向捲；預設上下左右 */
  axes?: Axis[]
  /** 元件的邊緣已經看得到了還要繼續捲嗎；預設不要。能拖到別的元件上時才要 */
  beyond?: () => boolean
}

type Axis = 'x' | 'y'

/** 往這個方向捲一點；捲不動（到底了、不能捲）回傳 false */
function nudge(el: Element, axis: Axis, by: number): boolean {
  const key = axis === 'x' ? 'scrollLeft' : 'scrollTop'
  const before = el[key]
  // 有設平滑捲動的容器也要馬上到
  el.scrollBy({ [axis === 'x' ? 'left' : 'top']: by, behavior: 'instant' })
  return el[key] !== before
}

/** 這個方向能不能捲：內容比框大，而且不是被鎖住的 */
export function canScroll(el: Element, axis: Axis, page: boolean): boolean {
  const [size, full] = axis === 'x' ? [el.clientWidth, el.scrollWidth] : [el.clientHeight, el.scrollHeight]
  if (full <= size + 1) return false
  const overflow = (node: Element) => getComputedStyle(node)[axis === 'x' ? 'overflowX' : 'overflowY']
  // 頁面本身沒設 overflow 也能捲；打開對話框時會鎖住（body 設 hidden）
  if (page) return ![el, document.body].some((node) => /hidden|clip/.test(overflow(node)))
  return /auto|scroll/.test(overflow(el))
}

/**
 * 拖到邊緣時自己捲：從游標底下最裡面的捲動區開始找，捲到底了換外面一層（最後是頁面）
 *
 * 手機上看板一次只看得到一欄，清單也比畫面長；沒有這個就拖不到看不見的地方。
 */
export function useEdgeScroll(root: () => HTMLElement | null, { axes = ['x', 'y'], beyond }: EdgeScrollOptions = {}): EdgeScroll {
  let first: { x: number; y: number } | null = null
  let last: MouseEvent | null = null
  let redo: (() => void) | null = null
  let frame = 0
  let clock = 0
  /** 這次連續捲了多久 */
  let run = 0

  function scroll(axis: Axis, ms: number): boolean {
    if (!first || !last) return false
    const at = axis === 'x' ? last.clientX : last.clientY
    const moved = at - first[axis]
    const page = document.scrollingElement
    const view = axis === 'x' ? document.documentElement.clientWidth : document.documentElement.clientHeight
    const hit = document.elementFromPoint?.(last.clientX, last.clientY) ?? null
    const host = root()
    let el: Element | null = host?.contains(hit) ? hit : host
    while (el) {
      const isPage = el === page || el === document.body
      const box = isPage ? null : el.getBoundingClientRect()
      const lo = Math.max(0, box ? (axis === 'x' ? box.left : box.top) : 0)
      const hi = Math.min(view, box ? (axis === 'x' ? box.right : box.bottom) : view)
      // 小小一塊不能整塊都算邊緣
      const edge = Math.min(EDGE, (hi - lo) / 4)
      // 往那一邊拖才捲：一開始就按在邊緣上的，拿起來不能馬上跑掉
      let speed = 0
      if (edge > 0 && moved > SLIP && at > hi - edge) speed = Math.min(1, (at - (hi - edge)) / edge)
      else if (edge > 0 && moved < -SLIP && at < lo + edge) speed = -Math.min(1, (lo + edge - at) / edge)
      if (speed && host && !host.contains(el) && !beyond?.()) {
        // 外層的捲動區：元件的邊緣已經露出來了，再捲只會越離越遠
        const own = host.getBoundingClientRect()
        const [start, end] = axis === 'x' ? [own.left, own.right] : [own.top, own.bottom]
        if (speed > 0 ? end <= hi - edge : start >= lo + edge) speed = 0
      }
      const target = isPage ? page : el
      if (speed && target && canScroll(target, axis, isPage) && nudge(target, axis, speed * PACE * Math.min(1, (hi - lo) / ROOMY) * ms)) return true
      // 固定在畫面上的（對話框）：後面的頁面不要跟著捲
      if (isPage || getComputedStyle(el).position === 'fixed') return false
      el = el.parentElement
    }
    return false
  }

  function tick(now: number): void {
    const ms = Math.min(50, Math.max(0, now - clock))
    clock = now
    const pace = ms * Math.min(1, 0.2 + run / WARM)
    const moved = axes.filter((axis) => scroll(axis, pace)).length > 0
    run = moved ? run + ms : 0
    if (moved) redo?.()
    frame = last ? requestAnimationFrame(tick) : 0
  }

  function track<E extends MouseEvent>(event: E, again: (event: E) => void): void {
    first ??= { x: event.clientX, y: event.clientY }
    last = event
    redo = () => again(event)
    if (frame) return
    clock = performance.now()
    frame = requestAnimationFrame(tick)
  }
  const again = () => void nextTick(() => redo?.())
  function stop(): void {
    cancelAnimationFrame(frame)
    frame = 0
    run = 0
    first = null
    last = null
    redo = null
  }
  onBeforeUnmount(stop)
  return { track, again, stop }
}
