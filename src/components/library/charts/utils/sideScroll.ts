/**
 * 圖比外面的框寬、要左右捲才看得完：手指左右滑是捲框，不是框選，不然旁邊的內容用手指到不了
 *
 * 兩種標記，樣式（styles/charts.css 的 --chart-pan）與手勢都看它們：
 * - data-more-start / data-more-end：圖表自己的框、ChptChartFrame，由 v-scroll-region 標在框上
 * - data-side-scroll：使用端自己包的左右捲容器，由 useSideScroll 標在圖上
 * @internal
 */
const MARKS = '[data-more-start], [data-more-end], [data-side-scroll]'

/** 在左右捲得動的框裡，旁邊還有沒看到的 */
export const inSideScroll = (el: Element): boolean => !!el.closest(MARKS)

/** 外面左右捲的框；沒有的話是整個頁面。先遇到會切掉內容的容器時為 null：沒有東西可以捲 */
export function sideScroller(el: Element): Element | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowX } = getComputedStyle(p)
    if (overflowX === 'auto' || overflowX === 'scroll') return p
    if (overflowX === 'hidden' || overflowX === 'clip') return null
  }
  return document.documentElement
}
