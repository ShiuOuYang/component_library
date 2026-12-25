import { vi } from 'vitest'

/**
 * 假的排版：jsdom 不排版，浮出的面板（v-stay-in-view）沒有位置可以量。
 *
 * - 外框、觸發元素：用 `place()` 給位置（畫面座標）；給函式的話每次重新問，可以模擬捲動
 * - 面板（`data-floating`）：照自己的 class（`top-full mt-1`、`right-0` …）擺在定位祖先旁邊，
 *   再套上 inline style 的 `translate`、`max-height`；`position: fixed` 的用 inline 的 `left`、`top`
 *
 * 用完由 `vi.restoreAllMocks()`、`vi.unstubAllGlobals()` 還原。
 */
export interface Spot {
  left: number
  top: number
  width: number
  height: number
  /** 外面縮放過：畫面上的大小是排版大小的幾倍 */
  scale?: number
}

const POSITIONED = '.relative, .absolute, .fixed, .sticky, [style*="position"]'
const STEP = 4

export function fakeLayout(view = { width: 800, height: 600 }) {
  const spots = new Map<Element, () => Spot>()
  const layout = {
    view,
    /** 面板還沒縮矮的大小；沒給寬度限制時就這麼大 */
    panel: { width: 200, height: 160 },
    place(el: Element, spot: Spot | (() => Spot)): void {
      spots.set(el, typeof spot === 'function' ? spot : () => spot)
    },
  }

  const isPanel = (el: Element) => el.hasAttribute('data-floating')
  const isUp = (el: Element) => (el as HTMLElement).style.position === 'fixed'
  const isShown = (el: Element) => (el as HTMLElement).style.display !== 'none' && !el.classList.contains('hidden')
  const anchorOf = (el: Element) => (el.parentElement?.closest(POSITIONED) ?? document.body) as HTMLElement
  const px = (value: string) => (value.endsWith('px') ? parseFloat(value) : undefined)
  const scaleOf = (el: Element) => spots.get(el)?.().scale ?? 1

  /** 排版的大小（還沒縮放） */
  function sizeOf(el: Element): { width: number; height: number } {
    if (!isPanel(el)) {
      const { width = 0, height = 0, scale = 1 } = spots.get(el)?.() ?? {}
      return { width: width / scale, height: height / scale }
    }
    if (!isShown(el)) return { width: 0, height: 0 }
    const { style } = el as HTMLElement
    const full = el.classList.contains('w-full') && !isUp(el) ? sizeOf(anchorOf(el)).width : undefined
    return { width: px(style.width) ?? full ?? layout.panel.width, height: Math.min(layout.panel.height, px(style.maxHeight) ?? Infinity) }
  }

  /** 自己的 `-translate-x-1/2` */
  function ownShift(el: Element): [number, number] {
    const { width, height } = sizeOf(el)
    return [el.classList.contains('-translate-x-1/2') ? -width / 2 : 0, el.classList.contains('-translate-y-1/2') ? -height / 2 : 0]
  }

  /** class 寫的位置，相對於定位祖先 */
  function offsetOf(el: Element): { left: number; top: number } {
    const has = (name: string) => el.classList.contains(name)
    /** `mt-1`、`left-2` 是幾像素 */
    const number = (name: string) => {
      const found = [...el.classList].find((c) => new RegExp(`^${name}-[\\d.]+$`).test(c))
      return found ? parseFloat(found.slice(name.length + 1)) * STEP : 0
    }
    const margin = (side: string) => number(`m${side}`)
    const { width, height } = sizeOf(el)
    const { width: w, height: h } = sizeOf(anchorOf(el))
    return {
      left: has('left-full') ? w + margin('l') : has('right-full') ? -width - margin('r') : has('right-0') ? w - width : has('left-1/2') ? w / 2 : number('left'),
      top: has('top-full') ? h + margin('t') : has('bottom-full') ? -height - margin('b') : has('bottom-0') ? h - height : has('top-1/2') ? h / 2 : 0,
    }
  }

  function rectOf(el: Element): DOMRect {
    if (!isPanel(el)) {
      const spot = spots.get(el)?.()
      return spot ? new DOMRect(spot.left, spot.top, spot.width, spot.height) : new DOMRect()
    }
    const { style } = el as HTMLElement
    const { width, height } = sizeOf(el)
    if (!width) return new DOMRect()
    const [x, y] = ownShift(el)
    if (isUp(el)) return new DOMRect((px(style.left) ?? 0) + x, (px(style.top) ?? 0) + y, width, height)
    const at = offsetOf(el)
    const from = rectOf(anchorOf(el))
    const k = scaleOf(anchorOf(el))
    const [dx = 0, dy = 0] = style.getPropertyValue('translate').split(' ').map((value) => parseFloat(value) || 0)
    return new DOMRect(from.left + (at.left + x + dx) * k, from.top + (at.top + y + dy) * k, width * k, height * k)
  }

  const read = <K extends keyof HTMLElement>(proto: object, name: K, get: (el: HTMLElement) => unknown) =>
    vi.spyOn(proto as HTMLElement, name, 'get' as never).mockImplementation(function (this: HTMLElement) {
      return get(this)
    } as never)
  read(HTMLElement.prototype, 'offsetWidth', (el) => sizeOf(el).width)
  read(HTMLElement.prototype, 'offsetHeight', (el) => sizeOf(el).height)
  read(HTMLElement.prototype, 'offsetLeft', (el) => (isPanel(el) ? offsetOf(el).left : 0))
  read(HTMLElement.prototype, 'offsetTop', (el) => (isPanel(el) ? offsetOf(el).top : 0))
  read(HTMLElement.prototype, 'offsetParent', (el) => (isPanel(el) ? (isUp(el) || !isShown(el) ? null : anchorOf(el)) : (el.parentElement?.closest(POSITIONED) ?? document.body)))
  read(Element.prototype, 'clientWidth', (el) => (el === document.documentElement ? layout.view.width : sizeOf(el).width))
  read(Element.prototype, 'clientHeight', (el) => (el === document.documentElement ? layout.view.height : sizeOf(el).height))
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this)
  })
  // 用了 fakeKeyboard() 的，畫面多高由它管
  if (!window.visualViewport) vi.stubGlobal('innerHeight', view.height)
  const computed = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
    const real = computed(el, pseudo)
    if (!isPanel(el)) return real
    const [x, y] = ownShift(el)
    const extra: Partial<CSSStyleDeclaration> = x || y ? { transform: `matrix(1, 0, 0, 1, ${x}, ${y})` } : {}
    return new Proxy(real, { get: (target, key) => (key in extra ? extra[key as never] : typeof target[key as never] === 'function' ? (target[key as never] as () => void).bind(target) : target[key as never]) })
  })
  return layout
}

/**
 * 假的最上層：jsdom 沒有 popover。`open` 是現在在最上層的，後面的蓋在上面。
 * 離開頁面、被移動過的，跟瀏覽器一樣自己掉出來。
 */
export function fakeTopLayer() {
  const open: HTMLElement[] = []
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>
  const drop = (el: HTMLElement) => {
    const at = open.indexOf(el)
    if (at >= 0) open.splice(at, 1)
  }
  const shown = () => open.filter((el) => el.isConnected)
  proto.showPopover = function (this: HTMLElement) {
    if (!this.hasAttribute('popover') || !this.isConnected || open.includes(this)) throw new DOMException('InvalidStateError')
    open.push(this)
  }
  proto.hidePopover = function (this: HTMLElement) {
    if (!open.includes(this)) throw new DOMException('InvalidStateError')
    drop(this)
  }
  const { matches } = Element.prototype
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
    return selector === ':popover-open' ? shown().includes(this as HTMLElement) : matches.call(this, selector)
  })
  const all = document.querySelectorAll.bind(document)
  vi.spyOn(document, 'querySelectorAll').mockImplementation(((selector: string) => (selector.includes(':popover-open') ? shown() : all(selector))) as never)
  return {
    open,
    /** 瀏覽器在元素換位置時會把它收走 */
    drop,
    restore() {
      delete proto.showPopover
      delete proto.hidePopover
    },
  }
}
