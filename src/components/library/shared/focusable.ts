/** 可以用 Tab 走到的元素；排除 disabled、tabindex="-1" 與隱藏的 input */
export const FOCUSABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
]
  // 🔧 原本只有最後一項排除 tabindex="-1"：分頁的 ✕、選單的項目這些 Tab 走不到的按鈕也被當成走得到
  .map((selector) => `${selector}:not([tabindex^="-"])`)
  .join(',')

/**
 * 元素是否對使用者可見。
 *
 * 不用 offsetWidth / offsetHeight 判斷：那是從「排版結果」反推可見性，
 * 在沒有排版引擎的環境（jsdom、SSR hydration 前、尚未 layout 的容器）
 * 所有元素都會被當成不可見，焦點陷阱於是靜默失效。
 * 改為直接檢查造成隱藏的原因，並往上檢查祖先的 display: none。
 * 附帶好處：Tab 的處理路徑不再需要讀取會觸發 reflow 的 offset* 屬性。
 */
export function isVisible(el: Element, container: Element): boolean {
  let node: Element | null = el
  while (node) {
    if ((node as HTMLElement).hidden) return false
    if (node.getAttribute('aria-hidden') === 'true') return false

    const style = window.getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return false

    if (node === container) break
    node = node.parentElement
  }
  return true
}

export function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => isVisible(el, container))
}
