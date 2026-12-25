/**
 * 可以放大、平移的畫面（組織圖、平面圖、影像比對、圖片檢視）的手勢：拖曳、兩指縮放、連點兩下
 *
 * 在手機上這種畫面常常跟螢幕一樣寬。一直攔著手指的話，頁面往下滑到這裡就卡住；完全不攔的話又移不動。
 * 所以還沒放大、沒移動過時，上下滑留給頁面捲動（元素設 touch-action: pan-y），左右滑、兩指縮放才是操作這個畫面；
 * 放大或移動過之後全部歸它（touch-action: none），按「顯示整張」再還給頁面。
 *
 * 座標都從掛事件的那個元素的左上角算。
 */
import { onBeforeUnmount, ref, type Ref } from 'vue'
import { isTouch } from './touchDrag'

export interface Spot {
  x: number
  y: number
}

export interface ViewGestureOptions<T> {
  /** 上下滑要留給頁面嗎（還沒放大、沒移動過） */
  scrolls: () => boolean
  /** 記下現在的畫面；拖到一半被中斷（瀏覽器改成捲動頁面、來電）時用 restore 還原 */
  save: () => T
  restore: (view: T) => void
  /** 用滑鼠或一根手指拖：這次移動了多少、現在在哪裡 */
  drag: (dx: number, dy: number, at: Spot, event: PointerEvent) => void
  /** 兩指縮放：倍率、中心點、中心點這次移動了多少 */
  pinch: (factor: number, at: Spot, dx: number, dy: number) => void
  /** 拖曳、縮放結束，手指全部放開（被中斷時不會呼叫） */
  end?: (event: PointerEvent) => void
  /** 滑鼠連按兩下、手指連點兩下 */
  double?: (at: Spot) => void
}

export interface ViewGestures {
  down: (event: PointerEvent) => void
  move: (event: PointerEvent) => void
  up: (event: PointerEvent) => void
  cancel: (event: PointerEvent) => void
  dblclick: (event: MouseEvent) => void
  /** 按著 */
  pressed: Ref<boolean>
  /** 正在拖曳或縮放（已經移動了） */
  dragging: Ref<boolean>
  /** 剛拖曳完的那一次 click 不算點擊：click 處理要先問，true 就略過 */
  consumeClick: () => boolean
}

/** 移動這麼多（px）才算拖曳；手指點一下時本來就會晃一點 */
const MOUSE_SLIP = 3
const TOUCH_SLIP = 10
/** 兩次點擊隔這麼久（毫秒）、這麼遠（px）以內算連點 */
const DOUBLE_MS = 300
const DOUBLE_PX = 30

const gap = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y)

export function useViewGestures<T>(options: ViewGestureOptions<T>): ViewGestures {
  const pressed = ref(false)
  const dragging = ref(false)
  const spots = new Map<number, Spot>()
  let el: HTMLElement | null = null
  let before: T
  /** wait：還看不出要做什麼；page：上下滑，交給頁面；drag：拖曳 */
  let mode: 'wait' | 'page' | 'drag' = 'wait'
  /** 這次的上下滑歸頁面 */
  let shared = false
  let pinched = false
  let lastTap: (Spot & { time: number }) | null = null
  let byTouch = false
  let skipClick = false
  let clickTimer: ReturnType<typeof setTimeout> | undefined

  function at(event: MouseEvent, from = event.currentTarget as Element | null): Spot {
    const box = (el ?? from)?.getBoundingClientRect()
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) }
  }
  function start(event: PointerEvent): void {
    if (dragging.value) return
    dragging.value = true
    // 拖出範圍也收得到；開始拖了才設，不然點裡面的東西時 click 會送到外層
    el?.setPointerCapture?.(event.pointerId)
  }
  function finish(): void {
    spots.clear()
    el = null
    pressed.value = false
    dragging.value = false
  }

  function down(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    // 滑鼠在視窗外放開，沒收到事件：重新開始
    if (spots.has(event.pointerId)) finish()
    // 第三根手指：不理它
    if (spots.size === 2) return
    if (!spots.size) {
      el = event.currentTarget as HTMLElement
      before = options.save()
      byTouch = isTouch(event)
      shared = byTouch && options.scrolls()
      mode = 'wait'
      pinched = false
      skipClick = false
      pressed.value = true
    }
    spots.set(event.pointerId, at(event))
  }

  function move(event: PointerEvent): void {
    const last = spots.get(event.pointerId)
    if (!last) return
    const now = at(event)
    if (spots.size === 2) {
      const other = [...spots].find(([id]) => id !== event.pointerId)![1]
      spots.set(event.pointerId, now)
      start(event)
      pinched = true
      const wide = gap(last, other)
      // 中心點跟著兩指移動一半
      options.pinch(wide > 0 ? gap(now, other) / wide : 1, { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }, (now.x - last.x) / 2, (now.y - last.y) / 2)
      return
    }
    if (mode === 'page') return
    const dx = now.x - last.x
    const dy = now.y - last.y
    if (mode === 'wait') {
      if (Math.hypot(dx, dy) < (byTouch ? TOUCH_SLIP : MOUSE_SLIP)) return
      // 上下滑：瀏覽器接著會改成捲動頁面，這段時間不要動
      if (shared && Math.abs(dy) >= Math.abs(dx)) {
        mode = 'page'
        return
      }
      mode = 'drag'
      start(event)
      if (byTouch) {
        // 手指從現在的位置起算，畫面不會突然跳一下
        spots.set(event.pointerId, now)
        options.drag(0, 0, now, event)
        return
      }
    }
    spots.set(event.pointerId, now)
    options.drag(dx, dy, now, event)
  }

  function up(event: PointerEvent): void {
    const last = spots.get(event.pointerId)
    if (!last) return
    spots.delete(event.pointerId)
    if (spots.size) {
      // 放開一根，剩下的那根接著拖
      mode = 'drag'
      return
    }
    const moved = dragging.value
    const tapped = byTouch && !moved && mode === 'wait'
    finish()
    if (moved) {
      skipClick = true
      clearTimeout(clickTimer)
      // 滑鼠的 click 緊接著就來；手指的會晚一點
      clickTimer = setTimeout(() => (skipClick = false), byTouch ? 400 : 0)
      options.end?.(event)
    }
    if (!tapped) lastTap = null
    else if (lastTap && event.timeStamp - lastTap.time < DOUBLE_MS && gap(lastTap, last) < DOUBLE_PX) {
      lastTap = null
      options.double?.(last)
    } else lastTap = { ...last, time: event.timeStamp }
  }

  function cancel(event: PointerEvent): void {
    if (!spots.delete(event.pointerId)) return
    // 兩指縮放過的留著：那不是要捲動頁面
    if (dragging.value && !pinched) options.restore(before)
    if (!spots.size) finish()
    lastTap = null
  }

  function dblclick(event: MouseEvent): void {
    // 有的瀏覽器在手指連點之後也會送 dblclick：上面已經處理過了
    if (!byTouch) options.double?.(at(event))
  }

  function consumeClick(): boolean {
    const was = skipClick
    skipClick = false
    return was
  }

  onBeforeUnmount(() => clearTimeout(clickTimer))
  return { down, move, up, cancel, dblclick, pressed, dragging, consumeClick }
}
