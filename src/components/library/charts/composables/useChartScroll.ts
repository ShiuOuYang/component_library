import { onBeforeUnmount, shallowReadonly, shallowRef, watch, type Ref } from 'vue'

export interface UseChartScrollOptions {
  /** 整張圖的寬度（svg 的 width） */
  width: () => number
  /** 固定在左邊的座標軸占多寬：捲到某個位置時要讓開 */
  pinned?: () => number
  /** 照時間排的圖：一開始看最新的（最右邊）；停在最右邊時，資料變多也跟著看最新的 */
  latest?: boolean
  /** 一開始要看的位置（已經有選取的項目）；null 為沒有 */
  initial?: () => number | null
}

export interface ChartScroll {
  /** 框裡看得到的範圍（svg 座標，含固定在左邊的部分）；放得下、不用捲時是 [-Infinity, Infinity] */
  view: Readonly<Ref<readonly [number, number]>>
  /** 把 svg 座標 x0～x1 捲進畫面，已經看得到就不動。鍵盤一格一格移動時用 */
  reveal: (x0: number, x1?: number) => void
  /** 跳到一個位置：看不到時捲到中間，兩邊都看得到前後 */
  jumpTo: (x: number) => void
  /** 鍵盤游標從哪裡開始：第 i 個看不到時，從看得到的裡面離它最近的開始（x 由左到右排） */
  startFrom: (i: number, count: number, x: (i: number) => number) => number
}

/** 捲到邊上時多留一點，看得到下一個 */
const PEEK = 24
const ALL: readonly [number, number] = [-Infinity, Infinity]

/**
 * 圖比框寬、在自己的框裡左右捲的圖共用：一開始看哪裡、把某個位置捲進畫面
 *
 * 鍵盤移動游標、跳到下一個訊號、外面改了選取時，要看的位置可能在框外，要捲過去。
 * 手指或滑鼠點的不要捲：點的當下圖動了，手指底下就換成別的東西。
 */
export function useChartScroll(target: Ref<HTMLElement | null | undefined>, options: UseChartScrollOptions): ChartScroll {
  const view = shallowRef(ALL)
  const pinned = options.pinned ?? (() => 0)
  let following = !!options.latest

  /** 重新看捲到哪裡（量當下的畫面，不等捲動事件） */
  function measure(): readonly [number, number] {
    const el = target.value
    const next = !el || el.scrollWidth <= el.clientWidth ? ALL : ([el.scrollLeft, el.scrollLeft + el.clientWidth] as const)
    if (next[0] !== view.value[0] || next[1] !== view.value[1]) view.value = next
    return next
  }
  function onScroll(): void {
    const el = target.value
    if (!el) return
    measure()
    following = !!options.latest && el.scrollLeft + el.clientWidth >= el.scrollWidth - 2
  }
  function scrollTo(left: number): void {
    target.value!.scrollLeft = left
    onScroll()
  }
  /** 大小或資料變了：原本停在最右邊的維持在最右邊 */
  function settle(): void {
    if (following && target.value) scrollTo(target.value.scrollWidth)
    else measure()
  }

  function reveal(x0: number, x1 = x0): void {
    const [left, right] = measure()
    if (x0 - PEEK < left + pinned()) scrollTo(x0 - PEEK - pinned())
    else if (x1 + PEEK > right) scrollTo(x1 + PEEK - target.value!.clientWidth)
  }
  function jumpTo(x: number): void {
    const [left, right] = measure()
    if (x < left + pinned() || x > right) scrollTo(x - (pinned() + target.value!.clientWidth) / 2)
  }
  function startFrom(i: number, count: number, x: (i: number) => number): number {
    const [left, right] = measure()
    let k = i
    while (k < count - 1 && x(k) < left + pinned()) k++
    while (k > 0 && x(k) > right) k--
    return k
  }

  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(settle)
  function detach(el: HTMLElement | null | undefined): void {
    el?.removeEventListener('scroll', onScroll)
    resize?.disconnect()
  }
  watch(
    target,
    (el, old) => {
      detach(old)
      if (!el) return
      el.addEventListener('scroll', onScroll, { passive: true })
      resize?.observe(el)
      const at = options.initial?.() ?? null
      if (at === null) settle()
      else {
        following = false
        jumpTo(at)
      }
    },
    { flush: 'post' }
  )
  watch(options.width, settle, { flush: 'post' })
  onBeforeUnmount(() => detach(target.value))

  return { view: shallowReadonly(view), reveal, jumpTo, startFrom }
}
