import { flushPromises } from '@vue/test-utils'
import { vi } from 'vitest'

/**
 * 最小的假版面（jsdom 沒有版面，全部是 0）：區塊由上往下疊，含 margin、padding 與框線（不合併）
 *   - svg：height 屬性；有 style.height（或 flex-basis）的照它，其他是內容的高度；至少 style.min-height。
 *     直排 flex 裡的 flex-1 不看 style.height，跟瀏覽器一樣
 *   - [data-row]、表格的一列（tr）、class="flex"（沒有 flex-col、flex-wrap）：子元素並排，都撐到跟最高的一樣高（stretch）
 *   - 絕對定位、display: none 不占位置
 * 沒有載入樣式表，所以除了上面的 flex 與 OUT_OF_FLOW，class 不影響排版，只認行內樣式。
 * 另外接管 ResizeObserver 與 requestAnimationFrame，由 frames() 一格一格往前走
 */
export interface FakeLayout {
  /** 外框圖表區的內高（內容決定高度時不會用到） */
  setBody: (height: number) => void
  /** 頁面的寬度，預設 900 */
  setWidth: (width: number) => void
  heightOf: (el: Element) => number
  /** 使用者把框捲到 left（手指、滾輪、捲軸） */
  scrollTo: (el: Element, left: number) => Promise<void>
  /** 跑幾個畫面更新：先做 rAF，再通知大小有變的 ResizeObserver */
  frames: (count?: number) => Promise<void>
  /** ResizeObserver 目前盯著幾個元素（檢查有沒有收乾淨） */
  observing: () => number
}

/** 絕對定位寫在 class（Tailwind 或元件的 scoped CSS）裡的元素 */
const OUT_OF_FLOW = [
  '.absolute',
  '.canvas-layer', // DualAxisComboChart
  '.ssm-layer, .ssm-canvas', // StatusScatterMap
  '.faceted-chart > .chart-title, .faceted-chart > .shared-legend',
  '.grid-facet-chart > .title-bar, .grid-facet-chart .cell-tools, .gf-scroller, .gf-more',
  '.pie-center',
].join(', ')

const px = (value = '') => parseFloat(value) || 0
/** 行內樣式的固定尺寸；100%、auto 這些不算 */
const fixed = (el: Element, side: 'width' | 'height') => {
  const value = (el as HTMLElement).style?.[side] ?? ''
  return value.endsWith('px') ? px(value) : 0
}
const isSvg = (el: Element) => el.tagName.toLowerCase() === 'svg'

interface Box {
  inFlow: boolean
  /** 上下的 margin 與 padding + 框線 */
  margin: [number, number]
  edge: [number, number]
}

export function installFakeLayout(bodySelector = '.chpt-chart-frame-body'): FakeLayout {
  let body = 0
  let width = 900
  // jsdom 的 getComputedStyle 很慢；沒有樣式表，結果只跟行內樣式有關
  const boxes = new WeakMap<Element, { key: string | null; box: Box }>()
  function boxOf(el: Element): Box {
    const key = el.getAttribute('style')
    const known = boxes.get(el)
    if (known && known.key === key) return known.box
    const s = getComputedStyle(el)
    const inline = (el as HTMLElement).style
    const box: Box = {
      inFlow: s.position !== 'absolute' && s.position !== 'fixed' && s.display !== 'none' && !el.matches(OUT_OF_FLOW),
      margin: [px(s.marginTop), px(s.marginBottom)],
      // 框線只認行內樣式：jsdom 對沒有框線的元素也回報 16px
      edge: [px(s.paddingTop) + px(inline?.borderTopWidth), px(s.paddingBottom) + px(inline?.borderBottomWidth)],
    }
    boxes.set(el, { key, box })
    return box
  }
  const isRow = (el: Element) => {
    const c = el.classList
    return el.hasAttribute('data-row') || el.tagName === 'TR' || (c.contains('flex') && !c.contains('flex-col') && !c.contains('flex-wrap'))
  }
  const flow = (el: Element) => Array.from(el.children).filter((c) => boxOf(c).inFlow)

  /** 沒有被撐高時的高度 */
  function naturalOf(el: Element): number {
    // 匯出時會暫時把圖表區攤開（style.height），那時照它的
    if (el.matches(bodySelector) && body) return el.getAttribute('style')?.includes('overflow') ? fixed(el, 'height') : body
    if (isSvg(el)) return Number(el.getAttribute('height')) || 0
    const { flexBasis, minHeight } = (el as HTMLElement).style ?? {}
    // 直排的 flex 裡 height 不算數：flex-1 是 flex-basis: 0%，容器高度不固定時照內容的高度
    const basis = el.classList.contains('flex-1') && el.parentElement?.classList.contains('flex-col')
    return Math.max(minHeight?.endsWith('px') ? px(minHeight) : 0, (basis ? 0 : fixed(el, 'height')) || px(flexBasis) || contentOf(el))
  }
  function contentOf(el: Element): number {
    const outer = (c: Element) => boxOf(c).margin[0] + naturalOf(c) + boxOf(c).margin[1]
    const heights = flow(el).map(outer)
    const [top, bottom] = boxOf(el).edge
    return top + bottom + (isRow(el) ? Math.max(0, ...heights) : heights.reduce((a, b) => a + b, 0))
  }
  function heightOf(el: Element): number {
    const parent = el.parentElement
    if (!parent || !isRow(parent) || fixed(el, 'height')) return naturalOf(el)
    return naturalOf(parent) - boxOf(parent).edge[0] - boxOf(parent).edge[1]
  }
  function topOf(el: Element): number {
    const parent = el.parentElement
    if (!parent) return 0
    let top = topOf(parent) + boxOf(parent).edge[0] + boxOf(el).margin[0]
    if (isRow(parent)) return top
    for (const child of flow(parent)) {
      if (child === el) break
      top += boxOf(child).margin[0] + heightOf(child) + boxOf(child).margin[1]
    }
    return top
  }

  /** 區塊跟容器一樣寬；svg 照 width 屬性；有 max-width: 100% 的不會比容器寬 */
  function widthOf(el: Element): number {
    if (isSvg(el)) return Number(el.getAttribute('width')) || 0
    const own = fixed(el, 'width')
    if (own && (el as HTMLElement).style.maxWidth !== '100%') return own
    const outer = el.parentElement ? widthOf(el.parentElement) : width
    return own ? Math.min(own, outer) : outer
  }

  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return new DOMRect(0, topOf(this), widthOf(this), heightOf(this))
  })
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return widthOf(this)
  })
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
    return widthOf(this)
  })
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
    return Math.max(widthOf(this), ...Array.from(this.querySelectorAll('svg, [style*="width"]')).map(widthOf))
  })
  // jsdom 的 scrollLeft 想設多少就是多少；瀏覽器會夾在範圍內
  const lefts = new WeakMap<Element, number>()
  vi.spyOn(Element.prototype, 'scrollLeft', 'get').mockImplementation(function (this: Element) {
    return lefts.get(this) ?? 0
  })
  vi.spyOn(Element.prototype, 'scrollLeft', 'set').mockImplementation(function (this: Element, value: number) {
    lefts.set(this, Math.max(0, Math.min(this.scrollWidth - this.clientWidth, value)))
  })
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
    return Math.max(heightOf(this), contentOf(this))
  })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return heightOf(this)
  })
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
    const style = (this as HTMLElement).style
    return heightOf(this) - px(style?.borderTopWidth) - px(style?.borderBottomWidth)
  })

  const sizeOf = (el: Element) => `${widthOf(el)}x${heightOf(el)}`
  const observers = new Set<FakeResizeObserver>()
  class FakeResizeObserver implements ResizeObserver {
    private seen = new Map<Element, string>()
    constructor(private callback: ResizeObserverCallback) {
      observers.add(this)
    }
    get size() {
      return this.seen.size
    }
    observe(el: Element) {
      this.seen.set(el, '')
    }
    unobserve(el: Element) {
      this.seen.delete(el)
    }
    disconnect() {
      this.seen.clear()
    }
    deliver() {
      const entries = [...this.seen]
        .filter(([el, last]) => last !== sizeOf(el))
        .map(([el]) => {
          this.seen.set(el, sizeOf(el))
          // contentRect 不含 padding 與框線
          const { edge } = boxOf(el)
          const s = getComputedStyle(el)
          const side = px(s.paddingLeft) + px(s.paddingRight)
          return { target: el, contentRect: new DOMRect(0, 0, widthOf(el) - side, heightOf(el) - edge[0] - edge[1]) } as unknown as ResizeObserverEntry
        })
      if (entries.length) this.callback(entries, this)
    }
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)

  let nextId = 0
  let queue = new Map<number, FrameRequestCallback>()
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    queue.set(++nextId, fn)
    return nextId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => queue.delete(id))

  return {
    setBody: (height) => (body = height),
    setWidth: (value) => (width = value),
    heightOf,
    async scrollTo(el, left) {
      el.scrollLeft = left
      el.dispatchEvent(new Event('scroll'))
      await flushPromises()
    },
    observing: () => [...observers].reduce((n, o) => n + o.size, 0),
    async frames(count = 6) {
      for (let i = 0; i < count; i++) {
        const run = queue
        queue = new Map()
        run.forEach((fn) => fn(0))
        await flushPromises()
        observers.forEach((o) => o.deliver())
        await flushPromises()
      }
    },
  }
}
