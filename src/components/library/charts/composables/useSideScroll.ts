import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { sideScroller } from '../utils/sideScroll'

/**
 * 固定寬度的圖（沒有開 autoResize）放在左右捲的容器裡：圖比容器寬時在圖上標 data-side-scroll，
 * 手指在圖上左右滑就交給容器捲（見 utils/sideScroll.ts）。沒有觸控螢幕時不做事
 *
 * 瀏覽器在手指碰到的那一刻就決定要不要捲，所以要先標好，不能等手指動了才看。
 *
 * @returns check：再看一次。容器的樣式改變時沒有通知，圖被碰到時順便看，下一次就是對的
 */
export function useSideScroll(target: Readonly<Ref<HTMLElement | null | undefined>>): { check: () => void } {
  let observer: ResizeObserver | null = null
  let watched: Element | null = null

  function check(): void {
    const el = target.value
    if (!el || !navigator.maxTouchPoints) return
    const box = sideScroller(el)
    // 看圖有沒有比框寬，不是框裡有沒有東西超出：旁邊別的表格太寬，不該讓這張圖不能框選
    const wide = (e: Element) => !!box && e.scrollWidth > box.clientWidth + 1
    el.toggleAttribute('data-side-scroll', !!box && wide(box) && wide(el))
    if (watched === box) return
    if (watched) observer?.unobserve(watched)
    if (box) observer?.observe(box)
    watched = box
  }

  onMounted(() => {
    const el = target.value
    if (!el || !navigator.maxTouchPoints) return
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(check)
      observer.observe(el)
    }
    check()
  })
  onBeforeUnmount(() => observer?.disconnect())
  return { check }
}
