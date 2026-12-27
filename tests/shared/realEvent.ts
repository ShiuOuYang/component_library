/**
 * 像真的有人按、打字那樣送出事件
 *
 * 瀏覽器在每一個監聽函式之間都會先跑完排隊的工作（Promise、Vue 的畫面更新）；測試裡的 dispatchEvent、trigger 是程式送的，
 * 一次跑完所有監聽才輪到它們。兩個監聽有先後關係的（指令、外層）用 dispatchEvent 測會過，實際上卻不會動。
 *
 * 用法：beforeEach(() => (stop = listenIn()))、afterEach(() => stop())，掛載之後 await really(el, new Event('change', { bubbles: true }))
 */
interface Heard {
  type: string
  fn: EventListenerOrEventListenerObject
  capture: boolean
}
const HEARD = new WeakMap<EventTarget, Heard[]>()

/** 開始記誰掛了什麼監聽（要在掛載之前）；傳回還原用的 */
export function listenIn(): () => void {
  const proto = EventTarget.prototype
  const { addEventListener: add, removeEventListener: remove } = proto
  const inCapture = (options: unknown) => (typeof options === 'object' ? !!(options as AddEventListenerOptions | null)?.capture : !!options)
  proto.addEventListener = function (type: string, fn: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
    const capture = inCapture(options)
    const list = HEARD.get(this) ?? []
    if (fn && !list.some((h) => h.type === type && h.fn === fn && h.capture === capture)) HEARD.set(this, [...list, { type, fn, capture }])
    add.call(this, type, fn, options)
  }
  proto.removeEventListener = function (type: string, fn: EventListenerOrEventListenerObject | null, options?: boolean | EventListenerOptions) {
    const capture = inCapture(options)
    HEARD.set(this, (HEARD.get(this) ?? []).filter((h) => h.type !== type || h.fn !== fn || h.capture !== capture))
    remove.call(this, type, fn, options)
  }
  return () => {
    proto.addEventListener = add
    proto.removeEventListener = remove
  }
}

/** 排隊的工作（Promise 裡再排的也算）都做完 */
export async function settled(): Promise<void> {
  for (let i = 0; i < 20; i++) await null
}

/** 照瀏覽器的順序一個一個呼叫監聽，中間都等排隊的工作做完 */
export async function really<E extends Event>(el: EventTarget, event: E): Promise<E> {
  const path: EventTarget[] = []
  for (let node = el as Node | null; node; node = node.parentNode) path.push(node)
  path.push(window)
  let stopped = false
  let atOnce = false
  event.stopPropagation = () => void (stopped = true)
  event.stopImmediatePropagation = () => void (stopped = atOnce = true)
  Object.defineProperty(event, 'target', { value: el, configurable: true })
  // Vue 不理「掛上去之前就發生」的事件，同一毫秒內掛載又觸發時會被當成之前的
  Object.assign(event, { _vts: Date.now() + 1 })
  const visit = async (node: EventTarget, capture: boolean) => {
    Object.defineProperty(event, 'currentTarget', { value: node, configurable: true })
    for (const h of HEARD.get(node) ?? []) {
      if (atOnce || h.type !== event.type || h.capture !== capture) continue
      if (typeof h.fn === 'function') h.fn.call(node, event)
      else h.fn.handleEvent(event)
      await settled()
    }
  }
  for (const node of [...path].reverse()) if (!stopped) await visit(node, true)
  for (const node of event.bubbles ? path : [el]) if (!stopped) await visit(node, false)
  return event
}
