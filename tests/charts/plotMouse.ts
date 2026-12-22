import { nextTick } from 'vue'

/**
 * 在 D3 的 brush / drag 上模擬滑鼠
 *
 * jsdom 沒有排版，clientX / clientY 就是繪圖區座標（d3.pointer 退回 getBoundingClientRect，全部是 0）。
 */

/** d3 的 brush / drag 從 event.view 取 window 來監聽 move / up；jsdom 的建構子不收 vitest 的 window，事後補上 */
export function mouse(target: EventTarget, type: string, x: number, y: number, init: MouseEventInit = {}): void {
  const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, ...init })
  Object.defineProperty(ev, 'view', { value: window })
  target.dispatchEvent(ev)
}

/** 在元素上按下、移到 (x1, y1)、放開（d3 的 brush / drag 在 window 上收 move / up） */
export async function dragOn(el: Element, [x0, y0]: [number, number], [x1, y1]: [number, number]): Promise<void> {
  mouse(el, 'mousedown', x0, y0)
  if (x0 !== x1 || y0 !== y1) {
    mouse(window, 'mousemove', (x0 + x1) / 2, (y0 + y1) / 2)
    mouse(window, 'mousemove', x1, y1)
  }
  mouse(window, 'mouseup', x1, y1)
  // 瀏覽器在放開後會再發一次 click；有拖動的話 d3 在 window 上把它吃掉（0ms 計時器解除），等它解除
  mouse(el, 'click', x1, y1)
  await new Promise((r) => setTimeout(r, 0))
  await nextTick()
}

/** 在同一點按下再放開 */
export const clickOn = (el: Element, x: number, y: number): Promise<void> => dragOn(el, [x, y], [x, y])

/**
 * 觸控事件；jsdom 的 TouchEvent 帶不了 touches，用一般事件補上
 * @param touches 還按著的手指
 * @param changed 這次有動到的手指；沒給時就是 touches 全部
 */
export function touch(target: EventTarget, type: string, touches: [number, number][], changed = touches): Event {
  const list = (points: [number, number][]) => points.map(([clientX, clientY], identifier) => ({ identifier, clientX, clientY, target }))
  const ev = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperties(ev, { touches: { value: list(touches) }, changedTouches: { value: list(changed) }, view: { value: window } })
  target.dispatchEvent(ev)
  return ev
}

/** 滑鼠底下的元素（jsdom 沒有 elementFromPoint）；傳 null 為沒有圖形。測完要呼叫 clearUnder */
export function setUnder(el: Element | null): void {
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => el ?? document.body })
}
export function clearUnder(): void {
  Reflect.deleteProperty(document, 'elementFromPoint')
}
