import { onBeforeUnmount, onMounted, type Ref } from 'vue'

export interface UseTouchHoverOptions {
  /** 收起提示（沒有提示時不要送出事件） */
  clear: () => void
  /** 手指左右滑到新的位置；給的話圖面要設 touch-action: pan-y（class 用 touch-pan-y） */
  follow?: (event: PointerEvent) => void
}

/** 手指動多遠（px）才決定是左右滑還是要捲動頁面 */
const SLOP = 4

/** 手指或觸控筆；沒有停在圖上方的狀態，離開螢幕就算離開元素 */
export const isTouch = (event: PointerEvent): boolean => event.pointerType === 'touch' || event.pointerType === 'pen'

/**
 * 觸控螢幕上看提示框：點一下打開、左右滑著看每一點、點圖以外的地方收起來
 *
 * 手指點一下之後，瀏覽器會補送 mousemove 與 click，所以用滑鼠事件寫的提示框點一下就會出現；少的是
 *  - 收起來：iOS 只有點到另一個可以按的東西時才送 mouseleave，點空白處提示框會一直留著
 *  - 左右滑：手指按著移動時沒有滑鼠事件，要從 pointermove 來。把回傳的 onPointermove 掛在收 mousemove 的同一個元素上
 */
export function useTouchHover(target: Ref<Element | null | undefined>, options: UseTouchHoverOptions): { onPointermove: (event: PointerEvent) => void } {
  let press: { id: number; x: number; y: number; kind: 'follow' | 'scroll' | null } | null = null

  function onDown(event: PointerEvent): void {
    if (!isTouch(event)) return
    if (target.value?.contains(event.target as Node)) {
      // 第二根手指（縮放頁面）：不跟
      press = press ? { ...press, kind: 'scroll' } : { id: event.pointerId, x: event.clientX, y: event.clientY, kind: null }
    } else options.clear()
  }
  function onPointermove(event: PointerEvent): void {
    if (!options.follow || !press || event.pointerId !== press.id) return
    if (!press.kind) {
      const [dx, dy] = [Math.abs(event.clientX - press.x), Math.abs(event.clientY - press.y)]
      if (Math.max(dx, dy) < SLOP) return
      press.kind = dx > dy ? 'follow' : 'scroll'
    }
    if (press.kind === 'follow') options.follow(event)
  }
  function onUp(event: PointerEvent): void {
    if (event.pointerId === press?.id) press = null
  }
  onMounted(() => {
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointerup', onUp, true)
    document.addEventListener('pointercancel', onUp, true)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', onDown, true)
    document.removeEventListener('pointerup', onUp, true)
    document.removeEventListener('pointercancel', onUp, true)
  })
  return { onPointermove }
}
