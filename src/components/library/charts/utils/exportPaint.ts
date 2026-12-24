/**
 * 匯出圖片：CSS 的顏色、漸層、框線 → SVG 圖形（圖表內部使用，沒有匯出）
 *
 * 匯出的 SVG 多半貼進簡報，不能只在瀏覽器裡看得對，所以只用最基本的寫法：
 * LibreOffice 遇到 rgba(…) 會整塊畫成黑色，要拆成色碼與 fill-opacity 兩個屬性。
 */
import { minOf } from './extent'

const SVG_NS = 'http://www.w3.org/2000/svg'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface Paint {
  color: string
  opacity: number
}

/** 小數第三位以後看不出差別，也避開 1e-7 這種有些軟體不認得的寫法 */
export const num = (v: number, digits = 2): number => {
  const k = 10 ** digits
  return Math.round(v * k) / k
}

/** 建一個 SVG 元素；undefined 的屬性不寫 */
export function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number | undefined> = {}): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined) node.setAttribute(k, String(typeof v === 'number' ? num(v) : v))
  }
  return node
}

const hex = (...rgb: number[]) => `#${rgb.map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('')}`

/** 其他色彩空間（oklch、lab、display-p3…）與色名：畫一點再讀回來 */
function readBack(color: string): Paint {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext?.('2d')
  if (!ctx?.getImageData) return { color, opacity: 1 }
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  return { color: hex(r, g, b), opacity: num(a / 255) }
}

/** CSS 顏色 → 色碼與不透明度；完全透明（不用畫）為 null */
export function toPaint(css: string | undefined): Paint | null {
  const color = css?.trim() ?? ''
  if (!color || color === 'none' || color === 'transparent') return null
  let paint: Paint
  const srgb = /^(rgba?|color)\((srgb )?([^)]*)\)$/.exec(color)
  if (srgb && (srgb[1] !== 'color' || srgb[2])) {
    const [r, g, b, a = 1] = (srgb[3].match(/-?[\d.]+(?:e-?\d+)?%?/g) ?? []).map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : Number(v)))
    const k = srgb[2] ? 255 : 1
    paint = { color: hex(r * k, g * k, b * k), opacity: num(a, 3) }
  } else if (/^#[\da-f]+$/i.test(color)) {
    const full = color.length < 6 ? `#${[...color.slice(1)].map((c) => c + c).join('')}` : color
    paint = { color: full.slice(0, 7), opacity: full.length > 7 ? num(parseInt(full.slice(7), 16) / 255) : 1 }
  } else {
    paint = readBack(color)
  }
  return paint.opacity > 0 ? paint : null
}

/** 顏色寫成屬性：fill="#rrggbb" fill-opacity="0.5" */
export const paintAttrs = (key: 'fill' | 'stroke' | 'stop', paint: Paint | null): Record<string, string | number | undefined> =>
  key === 'stop'
    ? { 'stop-color': paint?.color, 'stop-opacity': paint && paint.opacity < 1 ? paint.opacity : undefined }
    : { [key]: paint?.color ?? 'none', [`${key}-opacity`]: paint && paint.opacity < 1 ? paint.opacity : undefined }

/** 用最外層的逗號切開（顏色裡的逗號不算） */
function splitTop(text: string): string[] {
  const out: string[] = []
  let [depth, from] = [0, 0]
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')') depth--
    else if (text[i] === ',' && !depth) {
      out.push(text.slice(from, i))
      from = i + 1
    }
  }
  return [...out, text.slice(from)].map((s) => s.trim())
}

/** 漸層的方向（度，0 是往上、順時針）。to top right 這種要看長寬：中線會通過另外兩個角 */
function angleOf(text: string, { width, height }: Box): number | null {
  const deg = /^(-?[\d.]+)deg$/.exec(text)
  if (deg) return Number(deg[1])
  if (!text.startsWith('to ')) return null
  const [up, down, left, right] = ['top', 'bottom', 'left', 'right'].map((side) => text.includes(side))
  const corner = (Math.atan2(height, width) * 180) / Math.PI
  if (up) return right ? corner : left ? 360 - corner : 0
  if (down) return right ? 180 - corner : left ? 180 + corner : 180
  return right ? 90 : 270
}

/** 一層背景鋪在哪裡（background-size、-position）：沒寫就是整塊 */
function tileOf(style: CSSStyleDeclaration, i: number, box: Box): Box {
  const pick = (list: string) => {
    const all = splitTop(list || '')
    return (all[i % all.length] || '').split(' ')
  }
  const size = (v: string | undefined, side: number) => (!v || v === 'auto' ? side : v.endsWith('%') ? (parseFloat(v) / 100) * side : parseFloat(v))
  const [w, h] = pick(style.backgroundSize)
  const [width, height] = [size(w, box.width), size(h, box.height)]
  const place = (v: string | undefined, space: number) => (!v ? 0 : v.endsWith('%') ? (parseFloat(v) / 100) * space : parseFloat(v) || 0)
  const [x, y] = pick(style.backgroundPosition)
  return { x: box.x + place(x, box.width - width), y: box.y + place(y, box.height - height), width, height }
}

/** CSS 的 linear-gradient → <linearGradient>；其他種類的漸層、圖片為 null */
export function gradientOf(css: string, box: Box): SVGLinearGradientElement | null {
  const inner = /^(repeating-)?linear-gradient\((.*)\)$/s.exec(css)
  if (!inner) return null
  const parts = splitTop(inner[2])
  const given = angleOf(parts[0], box)
  const angle = ((given ?? 180) * Math.PI) / 180
  const [dx, dy] = [Math.sin(angle), -Math.cos(angle)]
  const length = Math.abs(box.width * dx) + Math.abs(box.height * dy)

  const stops: { paint: Paint | null; at: number | null }[] = []
  for (const part of given === null ? parts : parts.slice(1)) {
    if (/^-?[\d.]+(%|px)$/.test(part)) continue // 只有位置沒有顏色：顏色轉換的中點，差別很小
    const [, color, where] = /^(.*?)((?:\s+-?[\d.]+(?:%|px))*)$/.exec(part)!
    const at = (where.match(/-?[\d.]+(?:%|px)/g) ?? []).map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v) / (length || 1)))
    // 一個顏色寫兩個位置是一段純色
    for (const v of at.length ? at : [null]) stops.push({ paint: toPaint(color), at: v })
  }
  if (stops.length < 2) return null

  // 沒寫位置的平均分在前後兩個之間；位置不能比前一個小
  stops[0].at ??= 0
  stops[stops.length - 1].at ??= 1
  for (let i = 1, prev = 0; i < stops.length; i++) {
    if (stops[i].at === null) continue
    stops[i].at = Math.max(stops[i].at!, stops[prev].at!)
    for (let j = prev + 1; j < i; j++) stops[j].at = stops[prev].at! + ((stops[i].at! - stops[prev].at!) * (j - prev)) / (i - prev)
    prev = i
  }

  // 重複的漸層只寫一段，由 spreadMethod 接下去
  const [first, last] = inner[1] ? [stops[0].at!, stops[stops.length - 1].at!] : [0, 1]
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2]
  const [px, py] = [(at: number) => cx + dx * length * (at - 0.5), (at: number) => cy + dy * length * (at - 0.5)]
  const gradient = el('linearGradient', { gradientUnits: 'userSpaceOnUse', x1: px(first), y1: py(first), x2: px(last), y2: py(last), spreadMethod: inner[1] ? 'repeat' : undefined })
  stops.forEach(({ paint, at }, i) => {
    // 漸層到透明：用隔壁的顏色，不然中間會發黑（SVG 沒有先乘上透明度）
    const near = paint ?? stops[i - 1]?.paint ?? stops[i + 1]?.paint
    const stop = el('stop', { offset: num((at! - first) / (last - first || 1), 4), ...paintAttrs('stop', near ? { ...near, opacity: paint?.opacity ?? 0 } : null) })
    if (!near) stop.setAttribute('stop-opacity', '0')
    gradient.appendChild(stop)
  })
  return gradient
}

/** 上、右、下、左 */
type Sides<T> = [T, T, T, T]
/** 左上、右上、右下、左下；水平與垂直半徑 */
export type Radii = Sides<[number, number]>

const SQUARE: Radii = [[0, 0], [0, 0], [0, 0], [0, 0]]
const SIDES = ['Top', 'Right', 'Bottom', 'Left'] as const
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'] as const

/** 圓角半徑；加起來比邊長還長時照 CSS 的規則一起縮小（rounded-full 是 9999px） */
export function radiiOf(style: CSSStyleDeclaration, { width, height }: Box): Radii {
  const raw = CORNERS.map((c) => {
    const [h = '0', v = h] = (style[`border${c}Radius`] || '0').split(' ')
    const size = (text: string, side: number) => (text.endsWith('%') ? (parseFloat(text) / 100) * side : parseFloat(text) || 0)
    return [size(h, width), size(v, height)]
  }) as Radii
  const [a, b, c, d] = raw
  const k = minOf([[width, a[0] + b[0]], [width, d[0] + c[0]], [height, a[1] + d[1]], [height, b[1] + c[1]]].map(([side, sum]) => (sum > 0 ? side / sum : 1)), 1)
  return raw.map(([x, y]) => [x * k, y * k]) as Radii
}

/** 往內縮（框線的內緣）；給負數是往外擴（外框陰影）。直角外擴後還是直角 */
function inset(box: Box, radii: Radii, [top, right, bottom, left]: Sides<number>): [Box, Radii] {
  const shrink = ([x, y]: [number, number], dx: number, dy: number): [number, number] => (x > 0 && y > 0 ? [Math.max(0, x - dx), Math.max(0, y - dy)] : [0, 0])
  return [
    { x: box.x + left, y: box.y + top, width: Math.max(0, box.width - left - right), height: Math.max(0, box.height - top - bottom) },
    [shrink(radii[0], left, top), shrink(radii[1], right, top), shrink(radii[2], right, bottom), shrink(radii[3], left, bottom)],
  ]
}

function roundPath({ x, y, width, height }: Box, radii: Radii): string {
  const [x1, y1] = [x + width, y + height]
  const [a, b, c, d] = radii
  const arc = ([rx, ry]: [number, number], tx: number, ty: number) => (rx > 0 && ry > 0 ? `A${num(rx)} ${num(ry)} 0 0 1 ${num(tx)} ${num(ty)}` : '')
  return `M${num(x + a[0])} ${num(y)}H${num(x1 - b[0])}${arc(b, x1, y + b[1])}V${num(y1 - c[1])}${arc(c, x1 - c[0], y1)}H${num(x + d[0])}${arc(d, x, y1 - d[1])}V${num(y + a[1])}${arc(a, x + a[0], y)}Z`
}

/** 圓角方塊：四個角一樣用 <rect>（貼進簡報後比較好改），不一樣才用路徑 */
export function roundRect(box: Box, radii: Radii, attrs: Record<string, string | number | undefined> = {}): SVGElement {
  const [rx, ry] = radii[0]
  if (radii.every(([x, y]) => Math.abs(x - rx) < 0.01 && Math.abs(y - ry) < 0.01)) {
    return el('rect', { ...box, rx: rx || undefined, ry: ry !== rx ? ry : undefined, ...attrs })
  }
  return el('path', { d: roundPath(box, radii), ...attrs })
}

/** 兩個圓角方塊之間的一圈 */
const ring = (outer: Box, outerRadii: Radii, inner: Box, innerRadii: Radii, paint: Paint) =>
  el('path', { d: `${inner.width > 0 && inner.height > 0 ? roundPath(inner, innerRadii) : ''}${roundPath(outer, outerRadii)}`, 'fill-rule': 'evenodd', ...paintAttrs('fill', paint) })

export interface Border {
  width: number
  paint: Paint | null
  style: string
}

export const bordersOf = (style: CSSStyleDeclaration): Sides<Border> =>
  SIDES.map((side) => {
    const line = style[`border${side}Style`]
    const width = !line || line === 'none' || line === 'hidden' ? 0 : parseFloat(style[`border${side}Width`]) || 0
    return { width, paint: width ? toPaint(style[`border${side}Color`]) : null, style: line }
  }) as Sides<Border>

/** 框線以內（padding box）：內容從這裡開始被切掉 */
export const insideBorder = (box: Box, radii: Radii, borders: Sides<Border>): [Box, Radii] => inset(box, radii, borders.map((b) => b.width) as Sides<number>)

const dashOf = ({ style, width }: Border) => (style === 'dashed' ? `${num(width * (width < 3 ? 3 : 2))} ${num(width * (width < 3 ? 2 : 1))}` : style === 'dotted' ? `${num(width)} ${num(width)}` : undefined)

/** 四邊的框線。defs 給需要裁切的情況用（圓角又四邊顏色不同） */
function paintBorders(box: Box, radii: Radii, borders: Sides<Border>, into: SVGElement, addDef: (node: SVGElement) => string) {
  const shown = borders.filter((b) => b.paint)
  if (!shown.length) return
  const same = (a: Border, b: Border) => a.paint?.color === b.paint?.color && a.paint?.opacity === b.paint?.opacity && a.style === b.style
  const [top] = shown
  const [x, y, x1, y1] = [box.x, box.y, box.x + box.width, box.y + box.height]

  // 四邊一樣：一個空心的方塊，線畫在框線中間
  if (borders.every((b) => same(b, top) && b.width === top.width)) {
    const half = top.width / 2
    const [middle, r] = inset(box, radii, [half, half, half, half])
    into.appendChild(roundRect(middle, r, { ...paintAttrs('stroke', top.paint), fill: 'none', 'stroke-width': top.width, 'stroke-dasharray': dashOf(top) }))
    return
  }

  // 虛線、直角的單邊：一條線
  const square = radii.every(([rx, ry]) => !rx || !ry)
  if (shown.length === 1 ? square : shown.some(dashOf)) {
    borders.forEach((b, i) => {
      if (!b.paint) return
      const half = b.width / 2
      const [ax, ay, bx, by] = [[x, y + half, x1, y + half], [x1 - half, y, x1 - half, y1], [x, y1 - half, x1, y1 - half], [x + half, y, x + half, y1]][i]
      into.appendChild(el('line', { x1: ax, y1: ay, x2: bx, y2: by, ...paintAttrs('stroke', b.paint), 'stroke-width': b.width, 'stroke-dasharray': dashOf(b) }))
    })
    return
  }

  // 其他：框線內外緣之間的一圈。沒畫的那邊寬度是 0，內外緣貼在一起，不會畫出來
  const [inner, innerRadii] = insideBorder(box, radii, borders)
  if (borders.every((b) => !b.width || (b.paint && same(b, top)))) {
    into.appendChild(ring(box, radii, inner, innerRadii, top.paint!))
    return
  }
  // 顏色不同：每一邊只留自己那一塊，轉角沿著外角到內角的斜線切開
  const [ix, iy, ix1, iy1] = [inner.x, inner.y, inner.x + inner.width, inner.y + inner.height]
  const outer = [[x, y], [x1, y], [x1, y1], [x, y1]]
  const corners = [[ix, iy], [ix1, iy], [ix1, iy1], [ix, iy1]]
  const deep = (i: number, depth: number, axis: 0 | 1) => {
    const [ox, oy] = outer[i]
    const [vx, vy] = [corners[i][0] - ox, corners[i][1] - oy]
    const k = depth / (Math.abs(axis ? vy : vx) || 1)
    const limit = (v: number, half: number) => Math.min(half, Math.max(-half, v))
    return [ox + limit(vx * k, box.width / 2), oy + limit(vy * k, box.height / 2)]
  }
  borders.forEach((b, i) => {
    if (!b.paint) return
    const next = (i + 1) % 4
    const axis = i % 2 ? 0 : 1
    const depth = Math.max(b.width, radii[i][axis], radii[next][axis])
    const points = [outer[i], outer[next], deep(next, depth, axis), deep(i, depth, axis)].map((p) => p.map((v) => num(v)).join(',')).join(' ')
    if (square) {
      into.appendChild(el('polygon', { points, ...paintAttrs('fill', b.paint) }))
      return
    }
    const clip = el('clipPath')
    clip.appendChild(el('polygon', { points }))
    const part = ring(box, radii, inner, innerRadii, b.paint)
    part.setAttribute('clip-path', `url(#${addDef(clip)})`)
    into.appendChild(part)
  })
}

/** 沒有模糊的陰影（選取框、ring-*）：畫在框線外面或裡面一圈。有模糊的只是裝飾，不畫 */
function paintRings(css: string, box: Box, radii: Radii, borders: Sides<Border>, into: SVGElement, within: boolean) {
  if (!css || css === 'none') return
  // 寫在前面的疊在上面
  for (const shadow of splitTop(css).reverse()) {
    const isInset = /\binset\b/.test(shadow)
    const color = /[a-z-]+\([^)]*\)|#[\da-f]+/i.exec(shadow)?.[0] ?? ''
    const [dx = 0, dy = 0, blur = 0, spread = 0] = (shadow.replace(color, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat)
    const paint = toPaint(color)
    if (isInset !== within || blur || !paint || (!spread && !dx && !dy)) continue
    if (within) {
      const [pad, padRadii] = insideBorder(box, radii, borders)
      const widths = [spread + dy, spread - dx, spread - dy, spread + dx].map((v) => Math.max(0, v)) as Sides<number>
      into.appendChild(ring(pad, padRadii, ...inset(pad, padRadii, widths), paint))
    } else if (Math.max(Math.abs(dx), Math.abs(dy)) <= spread) {
      const [outer, outerRadii] = inset(box, radii, [dy - spread, -dx - spread, -dy - spread, dx - spread])
      into.appendChild(ring(outer, outerRadii, box, radii, paint))
    }
  }
}

/** 邊緣對齊到整數，跟畫面上一樣清楚；太細的（不到半格）保留原本的寬度，不會消失 */
export function snap(box: Box): Box {
  const edge = (from: number, size: number): [number, number] => {
    const [a, b] = [Math.round(from), Math.round(from + size)]
    return b > a ? [a, b - a] : [from, size]
  }
  const [[x, width], [y, height]] = [edge(box.x, box.width), edge(box.y, box.height)]
  return { x, y, width, height }
}

/**
 * 合併框線的表格（border-collapse）：線畫在格線正中間，不是畫在格子裡面
 * @param across 只畫這一段寬度（固定的欄位要把整列的線也補上）
 */
export function paintGridLines(style: CSSStyleDeclaration, outer: Box, into: SVGElement, addDef: (node: SVGElement) => string, across?: Box) {
  const box = snap(outer)
  const borders = bordersOf(style)
  const [wide] = inset(box, SQUARE, borders.map((b) => -Math.floor(b.width / 2)) as Sides<number>)
  if (across) {
    const none = { width: 0, paint: null, style: 'none' }
    const { x, width } = snap(across)
    paintBorders({ ...wide, x, width }, SQUARE, [borders[0], none, borders[2], none], into, addDef)
  } else {
    paintBorders(wide, SQUARE, borders, into, addDef)
  }
}

/**
 * 一個 HTML 元素自己的樣子：選取框、底色、漸層、框線
 * @param framed 畫不畫框線
 */
export function paintBox(style: CSSStyleDeclaration, outer: Box, into: SVGElement, addDef: (node: SVGElement) => string, framed = true): { box: Box; radii: Radii; borders: Sides<Border> } {
  const box = snap(outer)
  const radii = radiiOf(style, box)
  const borders = bordersOf(style)
  if (!(box.width > 0) || !(box.height > 0)) return { box, radii, borders }
  paintRings(style.boxShadow, box, radii, borders, into, false)
  const background = toPaint(style.backgroundColor)
  if (background) into.appendChild(roundRect(box, radii, paintAttrs('fill', background)))
  if (style.backgroundImage && style.backgroundImage !== 'none') {
    const layers = splitTop(style.backgroundImage)
    for (let i = layers.length - 1; i >= 0; i--) {
      const tile = tileOf(style, i, box)
      const gradient = tile.width > 0 && tile.height > 0 ? gradientOf(layers[i], tile) : null
      if (!gradient) continue
      const whole = tile.width >= box.width && tile.height >= box.height
      into.appendChild(roundRect(whole ? box : tile, whole ? radii : SQUARE, { fill: `url(#${addDef(gradient)})` }))
    }
  }
  paintRings(style.boxShadow, box, radii, borders, into, true)
  if (framed) paintBorders(box, radii, borders, into, addDef)
  return { box, radii, borders }
}
