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

/**
 * 指標事件：滑鼠、手指、觸控筆（用 usePointerDrag、useTouchHover 的圖）
 *
 * 按下之後的 pointermove / pointerup 是在 window 上收：發在 window，或發在有掛到 document 的元素上。
 * 滑過的提示框收的是 mousemove / mouseleave，用上面的 mouse()。
 * buttons 照瀏覽器：按著時是 1；要模擬「沒按著鍵的移動」就給 { buttons: 0 }
 */
export function pointer(target: EventTarget, type: string, x: number, y: number, init: PointerEventInit = {}): void {
  const buttons = type === 'pointerdown' || type === 'pointermove' ? 1 : 0
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons, ...init }))
}

/** 按下、拖到 (x1, y1)、放開，再補瀏覽器會送的 click；等「略過下一次 click」的計時器過去 */
export async function pointerDrag(el: Element, [x0, y0]: [number, number], [x1, y1]: [number, number], init: PointerEventInit = {}): Promise<void> {
  pointer(el, 'pointerdown', x0, y0, init)
  pointer(window, 'pointermove', x1, y1, init)
  await nextTick()
  pointer(window, 'pointerup', x1, y1, init)
  mouse(el, 'click', x1, y1)
  await new Promise((r) => setTimeout(r, 0))
  await nextTick()
}

const finger: PointerEventInit = { pointerType: 'touch', pointerId: 2 }

/** 手指按下、滑到 (x1, y1)、放開；滑過之後瀏覽器不送滑鼠事件與 click。end 用 pointercancel 模擬變成捲動頁面 */
export async function swipe(el: Element, [x0, y0]: [number, number], [x1, y1]: [number, number], end: 'pointerup' | 'pointercancel' | null = 'pointerup'): Promise<void> {
  pointer(el, 'pointerdown', x0, y0, finger)
  for (const k of [0.25, 0.5, 1]) pointer(el, 'pointermove', x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, finger)
  await nextTick()
  if (end) pointer(el, end, x1, y1, finger)
  await nextTick()
}

/** 手指點一下：放開後瀏覽器補送滑鼠事件與 click */
export async function tap(el: Element, x: number, y: number): Promise<void> {
  for (const type of ['pointerdown', 'pointerup', 'pointerleave']) pointer(el, type, x, y, finger)
  for (const type of ['mousemove', 'mousedown', 'mouseup', 'click']) mouse(el, type, x, y)
  await nextTick()
}

/** 滑鼠移到元素上：由外往內進入每一層，再動一下。回傳移開的函式 */
export async function hoverOn(el: Element, x: number, y: number): Promise<() => Promise<void>> {
  const path: Element[] = []
  for (let n: Element | null = el; n; n = n.parentElement) path.unshift(n)
  for (const n of path) mouse(n, 'mouseenter', x, y, { bubbles: false })
  mouse(el, 'mousemove', x, y)
  await nextTick()
  return async () => {
    for (const n of path.reverse()) mouse(n, 'mouseleave', x, y, { bubbles: false })
    await nextTick()
  }
}

/** 滑鼠底下的元素（jsdom 沒有 elementFromPoint）；傳 null 為沒有圖形，會變的給函式。測完要呼叫 clearUnder */
export function setUnder(el: Element | null | (() => Element | undefined)): void {
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => (typeof el === 'function' ? el() : el) ?? document.body })
}
export function clearUnder(): void {
  Reflect.deleteProperty(document, 'elementFromPoint')
}
