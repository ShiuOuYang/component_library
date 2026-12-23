import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { inSideScroll } from '../utils/sideScroll'
import { useSideScroll } from './useSideScroll'

export interface UseTouchHoverOptions {
  /** 收起提示（沒有提示時不要送出事件） */
  clear: () => void
  /** 手指左右滑到新的位置；給的話圖面要設 touch-action: pan-y（class 用 touch-pan-y） */
  follow?: (event: PointerEvent) => void
  /** 會開提示框的元素（CSS 選擇器）。給的話，游標移到圖上的空白處、手指點空白處也會收起來 */
  marks?: string
}

/** 手指動多遠（px）才決定是左右滑還是要捲動頁面 */
const SLOP = 4
/** 滑鼠離開標記多遠（px）才收起：經過標記之間的小縫不會閃一下，稍微滑出小圓點也還看得到 */
const DRIFT = 12
/** 圖例、工具列：點它們不算點空白處 */
const CONTROLS = 'button, a, input, select, textarea, label'

/** 手指或觸控筆；沒有停在圖上方的狀態，離開螢幕就算離開元素 */
export const isTouch = (event: PointerEvent): boolean => event.pointerType === 'touch' || event.pointerType === 'pen'

/**
 * 提示框什麼時候收起來，以及觸控螢幕上怎麼看：點一下打開、左右滑著看每一點、點圖以外的地方收起來
 *
 * 手指點一下之後，瀏覽器會補送 mousemove 與 click，所以用滑鼠事件寫的提示框點一下就會出現；少的是
 *  - 收起來：iOS 只有點到另一個可以按的東西時才送 mouseleave，點空白處提示框會一直留著
 *  - 左右滑：手指按著移動時沒有滑鼠事件，要從 pointermove 來。把回傳的 onPointermove 掛在收 mousemove 的同一個元素上
 *
 * 標記只有 mouseenter、整張圖才有 mouseleave 的圖要給 marks：不然游標移到空白處，上一個標記的提示框會一直留著
 *
 * 圖比外面左右捲的容器寬時，左右滑是捲容器，不跟（見 useSideScroll）
 */
export function useTouchHover(target: Ref<HTMLElement | null | undefined>, options: UseTouchHoverOptions): { onPointermove: (event: PointerEvent) => void } {
  const { check: checkScroll } = useSideScroll(target)
  let press: { id: number; x: number; y: number; kind: 'follow' | 'scroll' | null } | null = null
  /** 滑鼠最後一次在標記上的位置 */
  let seen: { x: number; y: number } | null = null

  function onMousemove(event: MouseEvent): void {
    const el = event.target as Element
    // 圖例、按鈕：離開圖面時已經收起來了
    if (!(el instanceof SVGElement)) seen = null
    else if (el.closest(options.marks!)) seen = { x: event.clientX, y: event.clientY }
    // 按著拖曳時不動，放開之後再判斷
    else if (seen && !event.buttons && Math.hypot(event.clientX - seen.x, event.clientY - seen.y) > DRIFT) {
      seen = null
      options.clear()
    }
  }
  function onDown(event: PointerEvent): void {
    if (!isTouch(event)) return
    const el = event.target as Element
    if (target.value?.contains(el)) {
      checkScroll()
      if (options.marks && !el.closest(`${options.marks}, ${CONTROLS}`)) options.clear()
      // 第二根手指（縮放頁面）：不跟
      press = press ? { ...press, kind: 'scroll' } : { id: event.pointerId, x: event.clientX, y: event.clientY, kind: null }
    } else options.clear()
  }
  function onPointermove(event: PointerEvent): void {
    if (!options.follow || !press || event.pointerId !== press.id) return
    if (!press.kind) {
      const [dx, dy] = [Math.abs(event.clientX - press.x), Math.abs(event.clientY - press.y)]
      if (Math.max(dx, dy) < SLOP) return
      press.kind = dx > dy && !inSideScroll(event.target as Element) ? 'follow' : 'scroll'
    }
    if (press.kind === 'follow') options.follow(event)
  }
  function onUp(event: PointerEvent): void {
    if (event.pointerId === press?.id) press = null
  }
  if (options.marks) {
    // capture：先收起上一筆，圖自己的 mousemove 再照新的位置畫游標線
    watch(
      target,
      (el, old) => {
        old?.removeEventListener('mousemove', onMousemove as EventListener, true)
        el?.addEventListener('mousemove', onMousemove as EventListener, true)
      },
      { immediate: true, flush: 'post' }
    )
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
