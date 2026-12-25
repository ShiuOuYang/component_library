/**
 * 假的全螢幕：jsdom 沒有。順序跟瀏覽器一樣 —— 先收走停用的那一邊的焦點，再送 `fullscreenchange`。
 *
 * 用完 `restore()`：先離開（浮層會搬回 `<body>`），再拿掉假的屬性。
 */
export function fakeFullscreen() {
  let full: Element | null = null
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => full })
  const change = (el: Element | null): void => {
    full = el
    const active = document.activeElement as HTMLElement | null
    if (el && active !== document.body && !el.contains(active)) active?.blur()
    document.dispatchEvent(new Event('fullscreenchange'))
  }
  return {
    enter: (el: Element) => change(el),
    leave: () => change(null),
    restore() {
      change(null)
      delete (document as unknown as Record<string, unknown>).fullscreenElement
    },
  }
}
