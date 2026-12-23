import { nextTick, onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { inSideScroll } from '../utils/sideScroll'
import { useSideScroll } from './useSideScroll'

export interface UseTouchHoverOptions {
  /** 收起提示（沒有提示時不要送出事件） */
  clear: () => void
  /** 手指左右滑到新的位置；給的話圖面要設 touch-action: pan-y（class 用 touch-pan-y） */
  follow?: (event: PointerEvent) => void
  /** 會開提示框的元素（CSS 選擇器）。給的話，游標移到圖上的空白處、手指點空白處也會收起來 */
  marks?: string
  /**
   * 會換新的資料。用游標位置算指到哪裡的圖（收 mousemove）要給：滑鼠停著、資料換了，照現在的畫面再算一次。
   * 每個圖形各自收 mouseenter 的不用，瀏覽器會自己補送
   */
  data?: () => unknown
  /** 更新後圖形要動多久（毫秒）才到新的位置。照畫面上的圖形找指到哪一個的要給，動完再算一次 */
  settle?: () => number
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
 *
 * 看板定時更新時，滑鼠停在圖上沒動：給 data 的話，更新後說明的是游標底下現在的那一個；
 * 鍵盤、手指打開的還是同一項，由各圖自己跟
 */
export function useTouchHover(target: Ref<HTMLElement | null | undefined>, options: UseTouchHoverOptions): { onPointermove: (event: PointerEvent) => void } {
  const { check: checkScroll } = useSideScroll(target)
  let press: { id: number; x: number; y: number; kind: 'follow' | 'scroll' | null } | null = null
  /** 滑鼠最後一次在標記上的位置 */
  let seen: { x: number; y: number } | null = null
  /** 滑鼠現在在圖上的位置；在別處、改用手指或鍵盤時沒有 */
  let mouse: { x: number; y: number; pressed: boolean } | null = null
  /** 正在補送 mousemove */
  let resending = false
  let settling: ReturnType<typeof setTimeout> | undefined

  function onMouse(event: PointerEvent): void {
    mouse = isTouch(event) ? null : { x: event.clientX, y: event.clientY, pressed: event.buttons > 0 }
  }
  function forgetMouse(): void {
    mouse = null
  }
  /**
   * 滑鼠已經在圖外了。
   * 🔧 整張圖被移到頁面上別的位置時（卡片、分面重新排序），瀏覽器不送 mouseleave，提示框會一直留著
   */
  function onOver(event: PointerEvent): void {
    if (!mouse || isTouch(event) || target.value?.contains(event.target as Node)) return
    // 一般移開時 mouseleave 緊接著就到，圖自己會收
    setTimeout(() => {
      if (!mouse) return
      mouse = null
      options.clear()
    })
  }
  /** 滑鼠停著、資料換了：在原地再送一次 mousemove。按著拖曳時不送 */
  async function resend(): Promise<void> {
    if (!mouse || mouse.pressed || resending) return
    // 等用 D3 畫的也畫好
    await nextTick()
    clearTimeout(settling)
    const wait = options.settle?.()
    if (wait) settling = setTimeout(rehover, wait + 50)
    await rehover()
  }
  async function rehover(): Promise<void> {
    const el = mouse && !mouse.pressed && document.elementFromPoint?.(mouse.x, mouse.y)
    if (!el || !target.value?.contains(el)) return
    resending = true
    el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, clientX: mouse!.x, clientY: mouse!.y }))
    // 外面收到通知後重新渲染、又給一份新的陣列：那一次不再送，不然會停不下來
    await nextTick()
    resending = false
  }
  if (options.data) watch(options.data, resend, { flush: 'post' })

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
  // capture：先收起上一筆，圖自己的 mousemove 再照新的位置畫游標線
  const onTarget: [type: string, listener: (event: never) => void, capture: boolean][] = [
    ['pointerover', onMouse, true],
    ['pointermove', onMouse, true],
    ['pointerdown', onMouse, true],
    ['pointerup', onMouse, true],
    // 不能用 capture：裡面每個元素離開時都會收到
    ['pointerleave', forgetMouse, false],
  ]
  if (options.marks) onTarget.push(['mousemove', onMousemove, true])
  watch(
    target,
    (el, old) => {
      for (const [type, listener, capture] of onTarget) {
        old?.removeEventListener(type, listener as EventListener, capture)
        el?.addEventListener(type, listener as EventListener, capture)
      }
    },
    { immediate: true, flush: 'post' }
  )
  const onDocument: [type: string, listener: (event: never) => void][] = [
    ['pointerdown', onDown],
    ['pointerup', onUp],
    ['pointercancel', onUp],
    ['pointerover', onOver],
    ['keydown', forgetMouse],
  ]
  onMounted(() => onDocument.forEach(([type, listener]) => document.addEventListener(type, listener as EventListener, true)))
  onBeforeUnmount(() => {
    forgetMouse()
    clearTimeout(settling)
    onDocument.forEach(([type, listener]) => document.removeEventListener(type, listener as EventListener, true))
  })
  return { onPointermove }
}
