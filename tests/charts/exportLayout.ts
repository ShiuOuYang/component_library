import { vi } from 'vitest'

/** 指定一個元素在畫面上的位置（jsdom 沒有版面，全部是 0） */
export function placeAt(el: Element, x: number, y: number, width: number, height: number) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(x, y, width, height))
}

/** 依 id 指定位置；沒有寫到的元素一律跟上層一樣大 */
export function placeAll(spots: Record<string, [number, number, number, number]>) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const known = this.closest('[id]')
    const spot = known && spots[known.id]
    return spot ? new DOMRect(...spot) : new DOMRect(0, 0, 0, 0)
  })
}

/**
 * 文字的假版面：每個字 10px 寬、每行 20px 高，從上層元素的左上角開始排，排到右邊就換行（white-space: nowrap 不換）。
 * 跟瀏覽器一樣，連續的空白只佔一格、行首的空白不佔位置
 * @returns 還原
 */
export function stubTextLayout(): () => void {
  const proto = Range.prototype as unknown as Record<string, unknown>
  /** 一個文字節點裡每個字的位置 */
  function charsOf(node: Text): { left: number; top: number; width: number }[] {
    const box = node.parentElement!.getBoundingClientRect()
    const wraps = getComputedStyle(node.parentElement!).whiteSpace !== 'nowrap'
    let [x, y, blank] = [box.left, box.top, true]
    return [...node.data].flatMap((char) => {
      const isBlank = /\s/.test(char)
      const width = isBlank && blank ? 0 : 10
      if (wraps && width && x + width > box.right + 0.01) [x, y] = [box.left, y + 20]
      const at = { left: x, top: y, width: isBlank && x === box.left ? 0 : width }
      x += at.width
      blank = isBlank
      // 一個字佔兩個位置的（表情符號）：兩半都在同一格
      return char.length === 2 ? [at, at] : [at]
    })
  }
  const rectsOf = (range: Range): DOMRect[] => {
    const root = range.commonAncestorContainer
    if (root.nodeType !== Node.TEXT_NODE) {
      return [...root.childNodes].flatMap((child) => {
        const inner = document.createRange()
        inner.selectNodeContents(child)
        return rectsOf(inner)
      })
    }
    const lines = new Map<number, DOMRect>()
    for (const { left, top, width } of charsOf(root as Text).slice(range.startOffset, range.endOffset)) {
      if (!width) continue
      const line = lines.get(top)
      if (line) line.width = left + width - line.x
      else lines.set(top, new DOMRect(left, top, width, 20))
    }
    return [...lines.values()]
  }
  proto.getClientRects = function (this: Range) {
    return rectsOf(this)
  }
  proto.getBoundingClientRect = function (this: Range) {
    const all = rectsOf(this)
    if (!all.length) return new DOMRect(0, 0, 0, 0)
    const [left, top] = [Math.min(...all.map((r) => r.left)), Math.min(...all.map((r) => r.top))]
    return new DOMRect(left, top, Math.max(...all.map((r) => r.right)) - left, Math.max(...all.map((r) => r.bottom)) - top)
  }
  return () => {
    delete proto.getClientRects
    delete proto.getBoundingClientRect
  }
}

/** 量字型用的假 canvas：字高＝字級的 1.2 倍（上 1、下 0.2），x 高半個字，每個字半個字寬 */
export function stubCanvas(extra: Record<string, unknown> = {}) {
  const fonts: string[] = []
  const ctx = {
    font: '',
    measureText(text: string) {
      fonts.push(this.font)
      const size = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 16)
      return { width: text.length * size * 0.5, fontBoundingBoxAscent: size, fontBoundingBoxDescent: size * 0.2, actualBoundingBoxAscent: size * 0.5 }
    },
    fillRect: vi.fn(),
    fillText: vi.fn(),
    scale: vi.fn(),
    drawImage: vi.fn(),
    getImageData: () => ({ data: [1, 2, 3, 255] }),
    createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    ...extra,
  }
  // 圖表自己也在 canvas 上畫：其他方法都當作有
  const full = new Proxy(ctx, { get: (target, key) => (key in target ? Reflect.get(target, key) : () => {}) })
  const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(full as unknown as CanvasRenderingContext2D)
  return { ctx, fonts, spy }
}

const PRESENTATION =
  'fill fill-opacity stroke stroke-opacity stroke-width stroke-dasharray stroke-linecap stroke-linejoin opacity clip-path mask filter marker-start marker-mid marker-end stop-color stop-opacity flood-color flood-opacity text-anchor dominant-baseline alignment-baseline paint-order font-size font-family font-weight font-style letter-spacing shape-rendering vector-effect visibility display overflow'.split(' ')
const NOT_INHERITED = /^(opacity|clip-path|mask|filter|stop-|flood-|alignment-baseline|vector-effect|display|overflow)/
/** 主題色 rgb(var(--t-accent) / 0.5) → rgb(1 2 3 / 0.5) */
const themed = (value: string) => value.replace(/var\(--[\w-]+\)/g, '1 2 3')

/**
 * 瀏覽器的 getComputedStyle 會算進 fill="…"、font-size="12" 這類屬性（也會往下繼承），也會換掉 CSS 變數；jsdom 不會：補上
 * @param extra 另外指定的樣式（用 id 對應），例如 jsdom 算不出來的 transform: matrix(…)
 */
export function stubPresentationAttributes(extra: Record<string, Record<string, string>> = {}) {
  const real = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((node, pseudo) => {
    const style = real(node, pseudo)
    const more = extra[node.id] ?? {}
    const isSvg = node instanceof SVGElement
    const valueOf = (name: string): string => {
      for (let n: Element | null = node; n instanceof SVGElement; n = NOT_INHERITED.test(name) ? null : n.parentElement) {
        const own = n.style.getPropertyValue(name) || n.getAttribute(name)
        if (own) return /^(font-size|stroke-width)$/.test(name) && /^[\d.]+$/.test(own) ? `${own}px` : themed(own)
      }
      return style.getPropertyValue(name)
    }
    return new Proxy(style, {
      get(target, key) {
        if (key === 'getPropertyValue') return (name: string) => (isSvg && PRESENTATION.includes(name) ? valueOf(name) : themed(target.getPropertyValue(name)))
        if (typeof key === 'string' && key in more) return more[key]
        const name = String(key).replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
        if (isSvg && PRESENTATION.includes(name)) return valueOf(name)
        const value = Reflect.get(target, key, target)
        return typeof value === 'function' ? value.bind(target) : typeof value === 'string' ? themed(value) : value
      },
    })
  })
}

/** 匯出的字串 → 可以查的文件；不是合法的 XML 就丟錯 */
export function parseSvg(svg: string): Element {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const broken = doc.querySelector('parsererror')
  if (broken) throw new Error(`不是合法的 XML：${broken.textContent}`)
  return doc.documentElement
}
