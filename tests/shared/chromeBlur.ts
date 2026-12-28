import { vi } from 'vitest'

/**
 * 跟 Chrome 一樣：搬動、拿掉有焦點的元素時，元素還在畫面上就先送出 blur、focusout。
 * jsdom、Firefox、Safari 不會；離開時送出的欄位要兩種都測到。用完 vi.restoreAllMocks()
 */
export function chromeBlur(): void {
  const { insertBefore, removeChild } = Node.prototype
  const leave = (node: Node) => {
    const el = document.activeElement
    if (!el || el === document.body || !node.isConnected || !node.contains(el)) return
    el.dispatchEvent(new FocusEvent('blur'))
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  }
  vi.spyOn(Node.prototype, 'insertBefore').mockImplementation(function <T extends Node>(this: Node, node: T, child: Node | null): T {
    leave(node)
    return insertBefore.call(this, node, child) as T
  })
  vi.spyOn(Node.prototype, 'removeChild').mockImplementation(function <T extends Node>(this: Node, node: T): T {
    leave(node)
    return removeChild.call(this, node) as T
  })
}
