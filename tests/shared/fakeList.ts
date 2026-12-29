import { vi } from 'vitest'

/**
 * 假的清單排版：jsdom 不排版，`useRowWindow` 量不到高度就會全部畫出來。
 *
 * - 標了 `data-window-row`、`data-window-gap` 的由上往下疊；列的高度由 `height` 決定，空白照自己的樣式
 * - 清單（或外面）有 `overflow-auto`、`overflow-y-auto` 的，在那一層裡捲，那一層高 `panel`；沒有的是整頁在捲
 *
 * 要在掛上元件之前呼叫；用完由 `vi.restoreAllMocks()`、`vi.unstubAllGlobals()` 還原。
 */
export interface FakeListOptions {
  /** 畫面多高 */
  view?: number
  /** 自己會捲的那一層多高 */
  panel?: number
  /** 清單上面還有多高的東西 */
  above?: number
  /** 清單多寬；0 是沒有顯示 */
  width?: number
  /** 一列多高 */
  height?: (row: HTMLElement) => number
}

const PART = '[data-window-row], [data-window-gap]'
/** 自己是清單：下一層就有 */
const DIRECT = ':scope > [data-window-row], :scope > [data-window-gap]'
const SCROLLS = '.overflow-auto, .overflow-y-auto'

export function fakeList({ view = 600, panel = 256, above = 0, width = 300, height = () => 32 }: FakeListOptions = {}) {
  /** 每一列的位置；畫面有變才重算，不然一千列每問一次就要從頭加一次 */
  const stacks = new Map<Element, { parts: HTMLElement[]; tops: Map<Element, number>; total: number }>()
  const changes = new MutationObserver(() => stacks.clear())
  const layout = {
    view,
    panel,
    above,
    width,
    scrolled: 0,
    get height() {
      return height
    },
    set height(next: (row: HTMLElement) => number) {
      height = next
      stacks.clear()
    },
    scroll,
    blank,
    resized,
    /** 清單全部的高度：畫出來的列加上空白 */
    total: (box: Element) => stackOf(box).total,
  }

  const scrollerOf = (el: Element): HTMLElement | null => el.closest<HTMLElement>(SCROLLS)
  const heightOf = (el: HTMLElement): number => (el.hasAttribute('data-window-gap') ? parseFloat(el.style.height) : height(el))
  function stackOf(box: Element) {
    if (changes.takeRecords().length) stacks.clear()
    let stack = stacks.get(box)
    if (!stack) {
      const parts = ([...box.children] as HTMLElement[]).filter((child) => child.matches(PART))
      const tops = new Map<Element, number>()
      const total = parts.reduce((sum, part) => (tops.set(part, sum), sum + heightOf(part)), 0)
      stacks.set(box, (stack = { parts, tops, total }))
      changes.observe(box, { childList: true, subtree: true, attributes: true })
    }
    return stack
  }

  /** 關著的選單、收起來的面板 */
  const isHidden = (el: Element) => !!el.closest('.hidden, [style*="display: none"]')

  function rectOf(el: Element): DOMRect {
    if (isHidden(el)) return new DOMRect()
    const part = el.closest<HTMLElement>(PART)
    if (part) {
      const box = part.parentElement!
      return new DOMRect(0, layout.above - layout.scrolled - (scrollerOf(box)?.scrollTop ?? 0) + (stackOf(box).tops.get(part) ?? 0), layout.width, heightOf(part))
    }
    const top = layout.above - layout.scrolled
    if (el.matches(SCROLLS)) return new DOMRect(0, top, layout.width, layout.panel)
    if (el.querySelector(DIRECT)) return new DOMRect(0, top - (scrollerOf(el)?.scrollTop ?? 0), layout.width, stackOf(el).total)
    return new DOMRect()
  }

  /** 捲到哪裡：清單自己會捲的捲它，不會的捲整頁 */
  function scroll(box: Element, to: number): void {
    const scroller = scrollerOf(box)
    if (scroller) scroller.scrollTop = to
    else layout.scrolled = to
    ;(scroller ?? document).dispatchEvent(new Event('scroll'))
  }

  /** 露出來的空白有多高：看得到的範圍裡不該有 */
  function blank(box: Element): number {
    const scroller = scrollerOf(box)
    const seen = scroller ? rectOf(scroller) : new DOMRect(0, 0, 0, layout.view)
    const top = Math.max(0, seen.top)
    const bottom = Math.min(layout.view, seen.bottom)
    return stackOf(box)
      .parts.filter((part) => part.hasAttribute('data-window-gap'))
      .map(rectOf)
      .reduce((sum, r) => sum + Math.max(0, Math.min(bottom, r.bottom) - Math.max(top, r.top)), 0)
  }

  const observed = new Map<Element, { notify: ResizeObserverCallback; width: number }>()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private notify: ResizeObserverCallback) {}
      observe(el: Element) {
        observed.set(el, { notify: this.notify, width: -1 })
      }
      unobserve(el: Element) {
        observed.delete(el)
      }
      disconnect() {
        for (const [el, { notify }] of observed) if (notify === this.notify) observed.delete(el)
      }
    }
  )
  /** 打開選單、改了 `width` 之後：通知在看大小的，等它們的下一格 */
  async function resized(): Promise<void> {
    for (const [el, seen] of observed) {
      const { width } = rectOf(el)
      if (width === seen.width) continue
      seen.width = width
      seen.notify([{ target: el, contentRect: rectOf(el) } as unknown as ResizeObserverEntry], {} as ResizeObserver)
    }
    await new Promise((done) => requestAnimationFrame(done))
  }

  const style = document.createElement('style')
  style.textContent = '.overflow-auto { overflow: auto } .overflow-y-auto { overflow-y: auto }'
  document.head.appendChild(style)

  const read = (proto: object, name: string, get: (el: HTMLElement) => unknown) =>
    vi.spyOn(proto as never, name as never, 'get' as never).mockImplementation(function (this: HTMLElement) {
      return get(this)
    } as never)
  read(HTMLElement.prototype, 'offsetWidth', (el) => rectOf(el).width)
  read(HTMLElement.prototype, 'offsetHeight', (el) => rectOf(el).height)
  read(Element.prototype, 'clientWidth', (el) => rectOf(el).width)
  read(Element.prototype, 'clientHeight', (el) => (el === document.documentElement ? layout.view : rectOf(el).height))
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    return [rectOf(this)] as unknown as DOMRectList
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this)
  })
  // 整頁在捲的：jsdom 沒有 scrollingElement
  const page = {}
  Object.defineProperty(page, 'scrollTop', { get: () => layout.scrolled, set: (to: number) => (layout.scrolled = to) })
  Object.defineProperty(document, 'scrollingElement', { configurable: true, get: () => page })
  Element.prototype.scrollIntoView = function (this: Element) {
    const box = this.closest(PART)?.parentElement
    if (!box) return
    const r = rectOf(this)
    const scroller = scrollerOf(box)
    const seen = scroller ? rectOf(scroller) : new DOMRect(0, 0, 0, layout.view)
    const by = r.top < seen.top ? r.top - seen.top : r.bottom > seen.bottom ? r.bottom - seen.bottom : 0
    if (by) scroll(box, (scroller?.scrollTop ?? layout.scrolled) + by)
  }
  // 跟瀏覽器一樣，焦點移過去會捲到看得見
  const { focus } = HTMLElement.prototype
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, options?: FocusOptions) {
    focus.call(this, options)
    if (!options?.preventScroll) this.scrollIntoView()
  })
  vi.stubGlobal('innerHeight', view)
  return layout
}
