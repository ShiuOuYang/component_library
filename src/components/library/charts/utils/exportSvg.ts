/**
 * 匯出圖片：把頁面上的 <svg> 複製成不靠頁面樣式也看得到的樣子（圖表內部使用，沒有匯出）
 *
 * 圖表的顏色、位置多半來自 CSS 變數、class 與 style，離開頁面就失效，要換成一般的 SVG 屬性。
 * 只寫跟上一層不一樣的：檔案小，貼進簡報後改一個群組的顏色，裡面的也會跟著變。
 *
 * 其他軟體跟瀏覽器不一樣的地方在這裡換掉（LibreOffice 實際開過）：
 * - rgba(…) 會變成黑色 → 色碼＋不透明度
 * - 看不懂 dominant-baseline → 直接算出基線的位置
 * - 看不懂 paint-order，文字會被自己的描邊蓋住 → 描邊與文字分成兩個
 * - 看不見的感應區會變成黑色方塊 → 不寫進檔案
 */
import { baselineShift, type MeasureFont } from './exportText'
import { el, num, paintAttrs, toPaint, type Box } from './exportPaint'

export const XLINK_NS = 'http://www.w3.org/1999/xlink'

type Values = Record<string, string>

/** 會往下繼承的屬性與預設值 */
const INHERITED: Values = {
  fill: '#000000',
  'fill-opacity': '1',
  'fill-rule': 'nonzero',
  'clip-rule': 'nonzero',
  stroke: 'none',
  'stroke-opacity': '1',
  'stroke-width': '1',
  'stroke-dasharray': 'none',
  'stroke-dashoffset': '0',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'stroke-miterlimit': '4',
  'font-family': '',
  'font-size': '',
  'font-weight': '400',
  'font-style': 'normal',
  'letter-spacing': 'normal',
  'word-spacing': '0',
  'text-anchor': 'start',
  'shape-rendering': 'auto',
  'marker-start': 'none',
  'marker-mid': 'none',
  'marker-end': 'none',
}
/** 只管自己的屬性 */
const OWN: Values = { opacity: '1', 'clip-path': 'none', mask: 'none', filter: 'none', 'vector-effect': 'none' }
/** 不是 SVG 屬性，只能寫在 style 裡 */
const STYLED: Values = { 'font-variant-numeric': 'normal', 'mix-blend-mode': 'normal' }

const PAINTS = ['fill', 'stroke'] as const
const HANDLED = new Set([...Object.keys(INHERITED), ...Object.keys(OWN), 'stop-color', 'stop-opacity', 'flood-color', 'flood-opacity', 'dominant-baseline', 'alignment-baseline', 'paint-order', 'text-decoration', 'visibility', 'display'])
/** 互動、無障礙與框架用的：靜態的圖用不到。路徑用控制字元串起來的 data-* 還會讓檔案不是合法的 XML */
const NOISE = /^(class|style|role|tabindex|focusable|cursor|pointer-events|transform|on.*|data-.*|aria-.*|xmlns.*)$/i

const SKIPPED = /^(script|style|animate|animateTransform|animateMotion|set|metadata)$/
const SHAPES = /^(path|rect|circle|ellipse|line|polyline|polygon|use)$/
const TEXTS = /^(text|tspan|textPath)$/
/** 本來就不畫、給別人引用的：不能用「看不看得見」判斷 */
const DEFINITIONS = /^(defs|clipPath|mask|pattern|marker|symbol|linearGradient|radialGradient|stop|filter|fe[A-Z]\w*|title|desc)$/

const px = (v: string) => v.replace(/([\d.])px/g, '$1')
/** 計算後的值全是小寫，其他軟體只認原本的寫法 */
const CASED: Values = { crispedges: 'crispEdges', geometricprecision: 'geometricPrecision', optimizespeed: 'optimizeSpeed' }
/** url("#id") → url(#id)：引號有些軟體認不得 */
const ref = (v: string) => v.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, 'url($1)')

/** 屬性裡的長度（px 或 em）；空的是 0，好幾個值或其他單位為 null */
function lengthOf(value: string | null, fontSize: number): number | null {
  if (!value?.trim()) return 0
  const m = /^\s*(-?[\d.]+(?:e-?\d+)?)(px|em)?\s*$/.exec(value)
  return m ? Number(m[1]) * (m[2] === 'em' ? fontSize : 1) : null
}

export type Matrix = [number, number, number, number, number, number]
export const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
]
/** 計算後的 transform（matrix(…)）；沒有變形或看不懂為 null */
export function matrixOf(css: string | undefined): Matrix | null {
  const inner = /^matrix\((.+)\)$/.exec(css ?? '')?.[1].split(',').map(Number)
  if (inner?.length === 6) return inner as Matrix
  const m = /^matrix3d\((.+)\)$/.exec(css ?? '')?.[1].split(',').map(Number)
  return m?.length === 16 ? [m[0], m[1], m[4], m[5], m[12], m[13]] : null
}
/** 以 (x, y) 為中心的變形，寫成 transform 屬性 */
export function matrixAttr(m: Matrix, x = 0, y = 0): string {
  const [a, b, c, d, e, f] = multiply(multiply([1, 0, 0, 1, x, y], m), [1, 0, 0, 1, -x, -y])
  if (a === 1 && !b && !c && d === 1) return `translate(${num(e)} ${num(f)})`
  return `matrix(${[a, b, c, d].map((v) => num(v, 5)).join(' ')} ${num(e, 3)} ${num(f, 3)})`
}

/** transform：屬性寫的照抄，用 CSS 設的（:style="{ transform }"）換成矩陣 */
function transformAttr(node: SVGElement, style: CSSStyleDeclaration): string | null {
  const attr = node.getAttribute('transform')
  const css = matrixOf(style.transform)
  if (!css) return attr
  const list = (node as SVGGraphicsElement).transform?.baseVal
  let own: Matrix = [1, 0, 0, 1, 0, 0]
  for (let i = 0; i < (list?.numberOfItems ?? 0); i++) {
    const { a, b, c, d, e, f } = list.getItem(i).matrix
    own = multiply(own, [a, b, c, d, e, f])
  }
  if (own.every((v, i) => Math.abs(v - css[i]) < 1e-3)) return attr
  let [ox, oy] = style.transformOrigin.split(' ').map(parseFloat)
  if (/fill|content/.test(style.transformBox)) {
    const b = (node as SVGGraphicsElement).getBBox()
    ox += b.x
    oy += b.y
  }
  return matrixAttr(css, ox || 0, oy || 0)
}

/** 畫面上的圖（<img>、<image>、<canvas>）→ data URL。跨來源的讀不出來，為 null */
export function pictureUrl(source: HTMLImageElement | HTMLCanvasElement | SVGImageElement, width: number, height: number): string | null {
  try {
    if (source instanceof HTMLCanvasElement) return source.toDataURL('image/png')
    const canvas = document.createElement('canvas')
    // 放大兩倍存，匯出高解析度的 PNG 也清楚
    canvas.width = Math.max(1, Math.round(width * 2))
    canvas.height = Math.max(1, Math.round(height * 2))
    canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

/** 嵌進檔案的圖。xlink:href 新舊軟體都認得 */
export function imageElement(url: string, box: Box): SVGImageElement {
  const image = el('image', { ...box, preserveAspectRatio: 'none' })
  image.setAttributeNS(XLINK_NS, 'xlink:href', url)
  return image
}

export interface SvgCopier {
  /** 整個 <svg> 放進 box 的位置，變成一個 <g>；沒有東西可畫時為 null */
  copy: (svg: SVGSVGElement, box: Box) => SVGGElement | null
  /** 單獨一個元素（別張圖的漸層、標記） */
  piece: (node: Element) => SVGElement[]
}

/**
 * @param addDef 放進匯出檔的 <defs>，回傳 id
 * @param onHtml <foreignObject> 裡的 HTML 交給誰畫
 */
export function svgCopier(measure: MeasureFont, addDef: (node: SVGElement) => string, onHtml?: (node: Element) => void): SvgCopier {
  /** 現在這張圖放大幾倍 */
  let zoom = 1

  /** 讀出樣式，把跟上一層不同的寫到 target；回傳這一層的值給下一層比 */
  function write(target: SVGElement, node: Element, style: CSSStyleDeclaration, above: Values, own = true): Values {
    const read = (name: string) => style.getPropertyValue(name) || node.getAttribute(name) || ''
    const values: Values = { ...above }
    for (const name of Object.keys(INHERITED)) {
      const v = read(name)
      if (v) values[name] = CASED[v] ?? ref(px(v))
    }
    for (const kind of PAINTS) {
      const v = read(kind)
      if (!v) continue
      if (/^(url\(|context-)/.test(v)) {
        values[kind] = ref(v)
        continue
      }
      const paint = toPaint(v)
      const alpha = read(`${kind}-opacity`)
      values[kind] = paint?.color ?? 'none'
      values[`${kind}-opacity`] = paint ? String(num(paint.opacity * (alpha === '' ? 1 : Number(alpha)), 3)) : '1'
    }
    for (const name of Object.keys(INHERITED)) if (values[name] !== above[name]) target.setAttribute(name, values[name])
    const styled: string[] = []
    for (const [name, initial] of Object.entries(STYLED)) {
      const v = read(name)
      if (!v) continue
      values[name] = v
      if (v !== (name === 'mix-blend-mode' ? initial : (above[name] ?? initial))) styled.push(`${name}:${v}`)
    }
    if (own) {
      for (const [name, initial] of Object.entries(OWN)) {
        const v = ref(read(name))
        if (!v || v === initial) continue
        // inset()、drop-shadow() 這類 CSS 函式不能當屬性
        if (/^url\(|^[\d.]+$|^non-/.test(v)) target.setAttribute(name, v)
        else styled.push(`${name}:${v}`)
      }
    }
    if (styled.length) target.setAttribute('style', styled.join(';'))
    return values
  }

  const drawn = (v: Values, kind: 'fill' | 'stroke') => v[kind] !== 'none' && Number(v[`${kind}-opacity`]) > 0 && (kind === 'fill' || parseFloat(v['stroke-width']) > 0)
  const painted = (v: Values, tag: string) => (tag !== 'line' && drawn(v, 'fill')) || drawn(v, 'stroke') || ['marker-start', 'marker-mid', 'marker-end'].some((m) => v[m] !== 'none')

  /** 描邊畫在下面的（paint-order: stroke）拆成兩個：先描邊、再填色 */
  function halo(node: SVGElement): SVGElement[] {
    const under = node.cloneNode(true) as SVGElement
    under.querySelectorAll('title').forEach((t) => t.remove())
    for (const n of [under, ...under.querySelectorAll('*')]) ['fill', 'fill-opacity'].forEach((a) => n.removeAttribute(a))
    under.setAttribute('fill', 'none')
    for (const n of [node, ...node.querySelectorAll('*')]) [...n.attributes].forEach((a) => a.name.startsWith('stroke') && n.removeAttribute(a.name))
    node.setAttribute('stroke', 'none')
    return [under, node]
  }

  /** 文字的 y、dy 換成 px，加上對齊線到基線的距離。parentShift 是外層 <text> 已經加過的 */
  function placeText(target: SVGElement, node: Element, style: CSSStyleDeclaration, parentShift: number | null, carry: number): number {
    const size = parseFloat(style.fontSize) || 16
    const shift = baselineShift(style, measure, zoom)
    const [y, dy, dx] = ['y', 'dy', 'dx'].map((name) => lengthOf(node.getAttribute(name), size))
    if (dx !== null && node.getAttribute('dx')?.includes('em')) target.setAttribute('dx', String(num(dx)))
    if (y === null || dy === null) {
      // 一個字一個位置的（y="10 20 30"）：照原樣，只有瀏覽器看得到對齊線
      if (shift) target.setAttribute('dominant-baseline', style.dominantBaseline)
      return shift
    }
    if (parentShift === null || node.hasAttribute('y')) {
      target.setAttribute('y', String(num(y + dy + shift)))
      target.removeAttribute('dy')
    } else {
      const move = dy + carry + shift - parentShift
      if (Math.abs(move) > 0.005) target.setAttribute('dy', String(num(move)))
      else target.removeAttribute('dy')
    }
    return shift
  }

  function children(node: Element, target: SVGElement, values: Values, keep: boolean, text: { shift: number; shown: boolean } | null) {
    // 字的大小不同，對齊線到基線的距離也不同；多移的要在後面移回來
    let carry = 0
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (!text?.shown) continue
        const data = (child as Text).data.replace(/[\t\n\r ]+/g, ' ')
        if (!data) continue
        if (carry && data.trim()) {
          const back = el('tspan', { dy: carry })
          back.textContent = data
          target.appendChild(back)
          carry = 0
        } else {
          target.appendChild(document.createTextNode(data))
        }
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const [copies, moved] = copyNode(child as Element, values, keep, text ? text.shift : null, carry)
        target.append(...copies)
        if (text && copies.length && (child as Element).tagName === 'tspan') carry = moved
      }
    }
  }

  /** 回傳複製出來的元素（看不見的是空的），與後面的字要移回來多少 */
  function copyNode(node: Element, above: Values, keep = false, parentShift: number | null = null, carry = 0): [SVGElement[], number] {
    const tag = node.tagName
    if (node.hasAttribute('data-export-ignore') || SKIPPED.test(tag)) return [[], 0]
    if (tag === 'title' || tag === 'desc') {
      const copy = el(tag)
      copy.textContent = node.textContent
      return [[copy], 0]
    }
    if (tag === 'foreignObject') {
      for (const child of node.children) onHtml?.(child)
      return [[], 0]
    }
    const style = getComputedStyle(node)
    const defined = DEFINITIONS.test(tag)
    if (!defined && (style.display === 'none' || style.opacity === '0')) return [[], 0]

    const target = document.createElementNS('http://www.w3.org/2000/svg', tag) as SVGElement
    for (const { name, value, namespaceURI } of node.attributes) {
      if (NOISE.test(name) || HANDLED.has(name)) continue
      if (namespaceURI) target.setAttributeNS(namespaceURI, name, value)
      else target.setAttribute(name, value)
    }
    const transform = transformAttr(node as SVGElement, style)
    if (transform) target.setAttribute('transform', transform)
    const values = write(target, node, style, above)

    if (tag === 'stop') {
      const paint = toPaint(style.getPropertyValue('stop-color') || node.getAttribute('stop-color') || '#000')
      const opacity = Number(style.getPropertyValue('stop-opacity') || node.getAttribute('stop-opacity') || 1)
      const attrs = paintAttrs('stop', { color: paint?.color ?? '#000000', opacity: num((paint?.opacity ?? 0) * opacity, 3) })
      for (const [k, v] of Object.entries(attrs)) if (v !== undefined) target.setAttribute(k, String(v))
      return [[target], 0]
    }
    if (tag.startsWith('fe') && style.floodColor) {
      const paint = toPaint(style.floodColor)
      target.setAttribute('flood-color', paint?.color ?? '#000000')
      target.setAttribute('flood-opacity', String(num((paint?.opacity ?? 0) * Number(style.floodOpacity || 1), 3)))
    }

    const hidden = style.visibility === 'hidden' || style.visibility === 'collapse'
    if (tag === 'image') {
      const at = ['x', 'y', 'width', 'height'].map((k) => (node as SVGImageElement)[k as 'x']?.baseVal?.value ?? 0)
      const url = hidden ? null : pictureUrl(node as SVGImageElement, at[2], at[3])
      if (!url) return [[], 0]
      target.removeAttribute('href')
      target.setAttributeNS(XLINK_NS, 'xlink:href', url)
      return [[target], 0]
    }

    const isText = TEXTS.test(tag)
    const inside = keep || tag === 'clipPath' || tag === 'symbol'
    let moved = 0
    if (isText) {
      const shift = tag === 'textPath' ? 0 : placeText(target, node, style, parentShift, carry)
      if (parentShift !== null && !node.hasAttribute('y')) moved = parentShift - shift
      const line = style.textDecorationLine
      if (line && line !== 'none') target.setAttribute('text-decoration', line)
      children(node, target, values, inside, { shift, shown: !hidden && painted(values, tag) })
    } else {
      children(node, target, values, inside, null)
    }

    if (!inside && !defined) {
      if (SHAPES.test(tag)) {
        const size = (name: string) => target.hasAttribute(name) && Number(target.getAttribute(name)) === 0
        if (hidden || !painted(values, tag) || (tag === 'rect' && (size('width') || size('height'))) || (tag === 'circle' && size('r'))) return [[], 0]
      } else if (![...target.childNodes].some((c) => !/^(title|desc)$/.test(c.nodeName))) {
        return [[], 0]
      }
    }
    if (tag === 'text' && !/^pre/.test(style.whiteSpace)) {
      // 開頭與結尾的空白瀏覽器不畫，別的軟體會讓置中的字偏一邊
      const texts: Text[] = []
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, (n) => (n.parentNode?.nodeName === 'title' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT))
      while (walker.nextNode()) texts.push(walker.currentNode as Text)
      if (texts.length) {
        texts[0].data = texts[0].data.replace(/^ +/, '')
        texts[texts.length - 1].data = texts[texts.length - 1].data.replace(/ +$/, '')
      }
      if (!texts.some((t) => t.data)) return [[], 0]
    }
    const strokeFirst = /^stroke/.test(style.getPropertyValue('paint-order') || node.getAttribute('paint-order') || '')
    if (strokeFirst && tag !== 'tspan' && (SHAPES.test(tag) || isText) && drawn(values, 'fill') && drawn(values, 'stroke')) return [halo(target), moved]
    return [[target], moved]
  }

  /** viewBox 換成位移與縮放；viewport 是框在圖的座標裡的範圍 */
  function fit(svg: SVGSVGElement, box: Box): { scale: [number, number]; move: [number, number]; viewport: Box } {
    const view = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number)
    const [vx, vy, vw, vh] = view.length === 4 && view.every(Number.isFinite) && view[2] > 0 && view[3] > 0 ? view : [0, 0, box.width, box.height]
    const ratio = svg.getAttribute('preserveAspectRatio') ?? ''
    let [sx, sy] = [box.width / vw, box.height / vh]
    if (!ratio.includes('none')) sx = sy = ratio.includes('slice') ? Math.max(sx, sy) : Math.min(sx, sy)
    const along = (name: 'x' | 'Y', space: number) => space * (new RegExp(`${name}Min`).test(ratio) ? 0 : new RegExp(`${name}Max`).test(ratio) ? 1 : 0.5)
    const [ax, ay] = [along('x', box.width - vw * sx), along('Y', box.height - vh * sy)]
    return {
      scale: [sx, sy],
      move: [box.x + ax - vx * sx, box.y + ay - vy * sy],
      viewport: { x: vx - ax / sx, y: vy - ay / sy, width: box.width / sx, height: box.height / sy },
    }
  }

  return {
    copy(svg, box) {
      const style = getComputedStyle(svg)
      const { scale: [sx, sy], move, viewport } = fit(svg, box)
      zoom = sy
      const group = el('g')
      const values = write(group, svg, style, INHERITED, false)
      children(svg, group, values, false, null)
      if (!group.hasChildNodes()) return null
      const [mx, my] = move.map((v) => num(v, 3))
      const same = Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4
      group.setAttribute('transform', `translate(${mx} ${my})${same ? '' : ` scale(${num(sx, 5)}${sx === sy ? '' : ` ${num(sy, 5)}`})`}`)
      // 超出圖框的部分畫面上看不到。真的有超出才裁切，貼進簡報後比較好拆開來改
      if (style.overflow !== 'visible' && style.overflowX !== 'visible') {
        const b = svg.getBBox?.()
        if (b && (b.x < viewport.x - 0.5 || b.y < viewport.y - 0.5 || b.x + b.width > viewport.x + viewport.width + 0.5 || b.y + b.height > viewport.y + viewport.height + 0.5)) {
          const clip = el('clipPath')
          clip.appendChild(el('rect', { ...viewport }))
          group.setAttribute('clip-path', `url(#${addDef(clip)})`)
        }
      }
      return group
    },
    piece: (node) => copyNode(node, INHERITED)[0],
  }
}
