import { holdFocus, useKeepFocus as useSharedKeepFocus } from '../../shared/useKeepFocus'

/** 自己搬動 DOM 的那一段（D3 排的長條、圖例）：做完之後焦點還在同一個項目 */
export function keepFocus(root: Element | null, move: () => void): void {
  const restore = holdFocus(root, true)
  move()
  restore()
}

/** 給 D3 的 filter：有焦點的那一個。要離場的先拿掉它，不等動畫做完，焦點才接得到旁邊的 */
export function isFocused(this: Element): boolean {
  return this === document.activeElement
}

/**
 * 焦點不會不見（見 shared/useKeepFocus）：清除選取之類的按鈕按了之後不見了，焦點交給旁邊的；
 * 資料更新後還在同一個項目
 *
 * 項目的先後變了（依數值排序的長條、跟著資料排的圖例），Vue 會搬動它們的元素。瀏覽器把搬動當成拿掉再放回來：
 * 焦點掉到頁面最上面，要重新按 Tab 走回來。搬完之後放回原本那一個；這中間的 blur 與 focus 不是使用者離開，
 * 不讓圖知道，不然鍵盤或手指打開的提示框每次更新都會收起來。
 *
 * 每個項目的 key 要用名稱，不能用第幾個：用第幾個時元素不會搬動，是裡面的內容換成別的項目
 */
export function useKeepFocus(): void {
  useSharedKeepFocus(undefined, { quiet: true, movesOnly: true })
}
