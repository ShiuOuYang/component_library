import { onBeforeUnmount } from 'vue'
import { holdLayout } from './dragHold'

export interface UsePointerDragOptions<T> {
  /** 按下時：回傳這次拖曳要帶著的資料；回傳 null 表示這裡不能拖 */
  start: (event: PointerEvent) => T | null
  /** 按著移動；離起點超過 threshold 之後才開始收到 */
  move?: (event: PointerEvent, state: T) => void
  /** 拖曳後放開；回傳 false 表示不算拖曳（例如還在同一格），接著的 click 照常處理 */
  end: (event: PointerEvent, state: T) => void | false
  /** 沒拖動就放開（一般點擊有 click 可用時不需要） */
  press?: (event: PointerEvent, state: T) => void
  /** 沒放開就結束：手指往上滑變成捲動頁面、按 Esc、元件卸載、沒收到放開的事件。把畫面還原，不要送出結果 */
  cancel?: (state: T) => void
  /** 移動超過這個距離（px）才算拖曳，免得手抖；預設 3 */
  threshold?: number
}

/**
 * 按住拖曳：滑鼠、手指、觸控筆同一套
 *
 * 只認一開始按下的那根手指。手指往上滑時瀏覽器會改成捲動頁面，送的是 pointercancel 而不是 pointerup ——
 * 沒處理的話拖曳狀態會留著，下一次點別的地方就突然冒出一段範圍。
 * 能拖的元素要設 touch-action（左右拖的圖面用 pan-y，拖曳線用 none），不然手指一動就被當成捲動。
 * 拖曳後瀏覽器仍可能送出 click，元件的 click 處理要先呼叫 consumeClick() 略過那一次。
 * 拖曳中圖的大小不變（見 dragHold）：旁邊的文字多一行時，比例尺才不會在手指底下換掉。
 */
export function usePointerDrag<T>(options: UsePointerDragOptions<T>): {
  onPointerdown: (event: PointerEvent) => void
  consumeClick: () => boolean
  /** 現在就中斷 */
  stop: () => void
} {
  const threshold = options.threshold ?? 3
  let active: { id: number; x: number; y: number; moved: boolean; state: T } | null = null
  let skipClick = false
  /** 圖的大小可以再調整了 */
  let settle: (() => void) | null = null

  function onMove(event: PointerEvent): void {
    if (!active || event.pointerId !== active.id) return
    // 放開時可能收不到事件（在系統選單、別的視窗上放開）：回來時已經沒按著鍵，當作取消
    if (event.pointerType === 'mouse' && !event.buttons) return stop()
    if (!active.moved && Math.hypot(event.clientX - active.x, event.clientY - active.y) < threshold) return
    active.moved = true
    settle ??= holdLayout()
    options.move?.(event, active.state)
  }
  function onUp(event: PointerEvent): void {
    if (!active || event.pointerId !== active.id) return
    const { moved, state } = active
    release()
    if (!moved) {
      options.press?.(event, state)
      return
    }
    try {
      skipClick = options.end(event, state) !== false
    } finally {
      letGo()
    }
    // 用手指拖曳時不會有 click；這一輪事件之後就不用再略過
    setTimeout(() => (skipClick = false))
  }
  function letGo(): void {
    settle?.()
    settle = null
  }
  function onCancel(event: PointerEvent): void {
    if (event.pointerId === active?.id) stop()
  }
  function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !active?.moved) return
    // 只取消這次拖曳，不要連外面的對話框一起關掉
    event.preventDefault()
    event.stopPropagation()
    stop()
    // 放開滑鼠時還會有一次 click
    skipClick = true
  }
  function release(): void {
    active = null
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
    window.removeEventListener('keydown', onKeydown, true)
  }
  function stop(): void {
    if (!active) return
    const { state } = active
    release()
    try {
      options.cancel?.(state)
    } finally {
      letGo()
    }
  }
  function onPointerdown(event: PointerEvent): void {
    if (event.button) return
    // 第二根手指：不影響正在拖的那根
    if (active && event.pointerId !== active.id && !event.isPrimary) return
    stop()
    skipClick = false
    const state = options.start(event)
    if (state === null) return
    active = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, state }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKeydown, true)
  }
  function consumeClick(): boolean {
    const was = skipClick
    skipClick = false
    return was
  }
  onBeforeUnmount(stop)
  return { onPointerdown, consumeClick, stop }
}
