import { getCurrentInstance, onBeforeUpdate, onUpdated } from 'vue'

const EVENTS = ['blur', 'focusout', 'focus', 'focusin']

/** 記住 root 裡面有焦點的那一個；搬動完後呼叫回傳的函式，把焦點放回去 */
function holdFocus(root: Element | null): () => void {
  const el = document.activeElement as HTMLElement | null
  if (!root || !el || el === root || !root.contains(el)) return () => {}
  // 焦點是被移到別的元素上：照常讓圖知道
  const quiet = (event: Event) => {
    const other = (event as FocusEvent).relatedTarget
    if (event.target === el && (!other || other === document.body)) event.stopPropagation()
  }
  for (const type of EVENTS) root.addEventListener(type, quiet, true)
  return () => {
    // preventScroll：正在看的位置不能因此跳掉
    if (el.isConnected && document.activeElement === document.body) el.focus({ preventScroll: true })
    for (const type of EVENTS) root.removeEventListener(type, quiet, true)
    // 真的不在了：補上剛才沒讓圖知道的那一次（Firefox、Safari 拿掉元素時本來就不會送）
    if (!el.isConnected) el.dispatchEvent(new FocusEvent('blur'))
  }
}

/** 自己搬動 DOM 的那一段（D3 排的長條、圖例）：做完之後焦點還在同一個項目 */
export function keepFocus(root: Element | null, move: () => void): void {
  const restore = holdFocus(root)
  move()
  restore()
}

/**
 * 資料更新後焦點還在同一個項目
 *
 * 項目的先後變了（依數值排序的長條、跟著資料排的圖例），Vue 會搬動它們的元素。瀏覽器把搬動當成拿掉再放回來：
 * 焦點掉到頁面最上面，要重新按 Tab 走回來。搬完之後放回原本那一個；這中間的 blur 與 focus 不是使用者離開，
 * 不讓圖知道，不然鍵盤或手指打開的提示框每次更新都會收起來。
 *
 * 每個項目的 key 要用名稱，不能用第幾個：用第幾個時元素不會搬動，是裡面的內容換成別的項目
 */
export function useKeepFocus(): void {
  const instance = getCurrentInstance()
  let restore = () => {}
  onBeforeUpdate(() => {
    const el = instance?.proxy?.$el as Node | null
    // 根節點前面有註解時（開發版會留著）拿到的是一個文字節點
    restore = holdFocus(el instanceof HTMLElement ? el : (el?.parentElement ?? null))
  })
  onUpdated(() => {
    restore()
    restore = () => {}
  })
}
