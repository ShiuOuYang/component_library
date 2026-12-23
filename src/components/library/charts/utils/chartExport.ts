/**
 * 圖表匯出：把畫面上的一塊區域（圖表 + 圖例 + 標題）轉成獨立的 SVG / PNG，或把資料轉成 CSV。
 *
 * 為什麼自己轉、不用 <foreignObject> 把 HTML 整包塞進 SVG：
 *   foreignObject 的 SVG 在 PowerPoint、Illustrator、Inkscape 裡都畫不出來 —— 匯出 SVG 多半就是要貼進簡報。
 *   這裡改成「看到什麼畫什麼」的純 SVG：
 *     - <svg>：複製成一個群組，頁面樣式給的顏色與位置換成一般的屬性（utils/exportSvg）
 *     - <canvas>（大量資料模式的散點、長條）、<img>、圖示字型：嵌成 <image>
 *     - HTML（圖例、標題、統計面板、表格）：底色、漸層、框線畫成圖形（utils/exportPaint），
 *       文字照畫面上量到的位置寫成 <text>（utils/exportText），輸入框的值、勾選也畫（utils/exportControls）
 *   PNG 由同一份 SVG 畫到 canvas 產生，兩種格式內容一致。
 *
 * 不會出現在匯出結果裡的：
 *   - display:none、visibility:hidden、opacity:0 的元素
 *   - 螢幕閱讀器專用（1×1 px 裁切）的元素
 *   - 標了 data-export-ignore 的元素（例如重設縮放鈕、外框自己的工具列）
 *   - 模糊的陰影、::before / ::after 的裝飾
 */

import { surfaceBehind } from '../../shared/surface'
import { controlParts, contentBox, iconPart, isIcon, isNativeFace, markerPart } from './exportControls'
import { el, insideBorder, paintAttrs, paintBox, paintGridLines, roundRect, toPaint, type Box } from './exportPaint'
import { imageElement, matrixAttr, matrixOf, multiply, pictureUrl, svgCopier, XLINK_NS, type Matrix } from './exportSvg'
import { fontFaces, fontUses } from './exportFonts'
import { fontMeasurer, textElement, textRuns, verticalText, type Cut } from './exportText'

export type ChartExportFormat = 'png' | 'svg'

export interface ChartExportOptions {
  /** 底色（CSS 顏色）。不給時取區域本身（或最近有底色的祖先）的底色；'transparent' 為透明 */
  background?: string
  /** PNG 的倍率（預設 2，簡報投影也清楚） */
  scale?: number
  /** 四周留白（px，預設 12） */
  padding?: number
  /**
   * 把圖上用到的網頁字型放進檔案（exportChart 用）。
   * PNG 預設開啟，字才會跟畫面一樣；SVG 預設關閉：檔案會大很多，簡報與繪圖軟體也讀不到裡面的字型
   */
  embedFonts?: boolean
}

/** 會裁切子內容（捲動容器、overflow:hidden）。也看簡寫 overflow：不是每個環境都會展開成 overflowX / overflowY */
function clipsContent(style: CSSStyleDeclaration): boolean {
  return [style.overflow, style.overflowX, style.overflowY].some((v) => !!v && v.split(/\s+/).some((part) => part !== 'visible'))
}

const isInline = (style: CSSStyleDeclaration) => /^(inline|contents)$/.test(style.display)
const isHidden = (style: CSSStyleDeclaration) => style.visibility === 'hidden' || style.visibility === 'collapse'

/** 旋轉、縮放（CSS 有四個屬性可以寫）；單純位移不用管，量到的位置已經算進去。沒有為 null */
function turnOf(style: CSSStyleDeclaration): Matrix | null {
  let m: Matrix = [1, 0, 0, 1, 0, 0]
  const [tx = 0, ty = 0] = /^-?[\d.]+px/.test(style.translate ?? '') ? style.translate.split(' ').map(parseFloat) : []
  m = multiply(m, [1, 0, 0, 1, tx, ty])
  const turn = /^(-?[\d.]+)deg$/.exec(style.rotate ?? '')
  if (turn) {
    const a = (Number(turn[1]) * Math.PI) / 180
    m = multiply(m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0])
  }
  const [kx, ky = kx] = /^-?[\d.]/.test(style.scale ?? '') ? style.scale.split(' ').map(Number) : [1]
  m = multiply(multiply(m, [kx, 0, 0, ky, 0, 0]), matrixOf(style.transform) ?? [1, 0, 0, 1, 0, 0])
  const [a, b, c, d] = m
  return Math.abs(a - 1) + Math.abs(b) + Math.abs(c) + Math.abs(d - 1) > 1e-4 ? m : null
}

/**
 * 暫時把旋轉、縮放拿掉再量：轉過的元素量到的是外接的方框，換行、文字的位置都不對。
 * @description 還原時先放回變形、讓瀏覽器算完，最後才放回 transition，不然會多播一次動畫
 */
function straightened(node: HTMLElement, work: () => void) {
  const { style } = node
  const before = node.getAttribute('style')
  style.setProperty('transition', 'none', 'important')
  // 變形過的元素是裡面絕對定位元素的基準，拿掉後要留住這一點
  style.setProperty('will-change', 'transform')
  for (const name of ['transform', 'translate', 'rotate', 'scale']) style.setProperty(name, 'none', 'important')
  try {
    work()
  } finally {
    if (before === null) node.removeAttribute('style')
    else node.setAttribute('style', before)
    style.setProperty('transition', 'none', 'important')
    void getComputedStyle(node).transform
    if (before === null) node.removeAttribute('style')
    else node.setAttribute('style', before)
  }
}

interface Clip {
  node: Element
  id: string
}
/** 一層：z-index 只在同一層裡比前後。定位的元素（固定的表頭、浮在圖上的標籤）等其他內容畫完才畫 */
interface Layer {
  base: SVGElement
  /** z-index 為負的放這裡：在自己的底色上面、內容下面 */
  under?: SVGElement
  items: { node: Element; z: number; paint: () => void }[]
}
/** 從外層傳下來的 */
interface Outer {
  cut?: Cut
  decoration: string
  /** 在 flex / grid 裡：不用定位 z-index 也有效 */
  arranged: boolean
  /** 合併框線的表格：線等整張表的底色都畫完才畫，不然會被格子蓋住 */
  grid?: (() => void)[]
}

interface Drawing {
  out: SVGSVGElement
  width: number
  height: number
}

function draw(root: HTMLElement | SVGSVGElement, options: ChartExportOptions): Drawing {
  const padding = options.padding ?? 12
  const origin = root.getBoundingClientRect()
  const width = Math.ceil(origin.width + padding * 2)
  const height = Math.ceil(origin.height + padding * 2)
  /** 畫面座標 → 匯出檔的座標 */
  const at = { x: padding - origin.left, y: padding - origin.top }
  const boxOf = (r: DOMRect): Box => ({ x: r.left + at.x, y: r.top + at.y, width: r.width, height: r.height })

  // xmlns 不要自己設：元素是 createElementNS 建的，序列化時會自動加上；再設一次在 jsdom（與部分瀏覽器）會變成重複屬性、不是合法的 XML
  const out = el('svg', { width, height, viewBox: `0 0 ${width} ${height}` })
  out.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns:xlink', XLINK_NS)
  // 中文字型跟著語言選（同一個字台灣、日本的寫法不同）；頁面不准瀏覽器自己加粗時也要一樣
  const lang = root.closest('[lang]')?.getAttribute('lang')
  if (lang) out.setAttribute('lang', lang)
  const synthesis = getComputedStyle(root).getPropertyValue('font-synthesis')
  if (synthesis.startsWith('none')) out.setAttribute('style', 'font-synthesis:none')

  const background = options.background ?? surfaceBehind(root, '#ffffff')
  if (background !== 'transparent') out.appendChild(el('rect', { x: 0, y: 0, width, height, ...paintAttrs('fill', toPaint(background)) }))
  const defs = el('defs')
  out.appendChild(defs)
  let seq = 0
  const addDef = (node: SVGElement) => {
    node.id = `chpt-export-${++seq}`
    defs.appendChild(node)
    return node.id
  }

  const measure = fontMeasurer()
  /** <foreignObject> 裡的 HTML：先記著，圖畫完再畫在上面 */
  const embedded: Element[] = []
  const svgs = svgCopier(measure, addDef, (node) => embedded.push(node))

  const openClips = (base: SVGElement, clips: Clip[]) =>
    clips.reduce<SVGElement>((into, { id }) => {
      const group = el('g', { 'clip-path': `url(#${id})` })
      into.appendChild(group)
      return group
    }, base)

  /** 這個元素（含子孫）要不要畫 */
  function isSkipped(node: Element, style: CSSStyleDeclaration): boolean {
    if (node.hasAttribute('data-export-ignore')) return true
    if (style.display === 'none' || style.opacity === '0') return true
    // sr-only：1×1 px、overflow hidden（Tailwind 的 .sr-only）
    const rect = node.getBoundingClientRect()
    return rect.width <= 1 && rect.height <= 1 && style.overflow === 'hidden'
  }

  /** 找到元素該在哪一層：定位過的先排隊 */
  function visit(node: Element, into: SVGElement, layer: Layer, clips: Clip[], outer: Outer) {
    const style = getComputedStyle(node)
    if (isSkipped(node, style)) return
    const positioned = !!style.position && style.position !== 'static'
    const z = (positioned || outer.arranged) && Number.isFinite(parseInt(style.zIndex)) ? parseInt(style.zIndex) : null
    if (z || (positioned && style.position !== 'relative')) {
      // 絕對定位的元素不受「基準以內」的捲動框裁切
      const base = style.position === 'absolute' ? (node as HTMLElement).offsetParent : null
      const own = base ? clips.filter((c) => c.node.contains(base)) : clips
      layer.items.push({ node, z: z ?? 0, paint: () => place(node, style, openClips(z && z < 0 ? layer.under! : layer.base, own), layer, own, outer, z !== null) })
    } else {
      place(node, style, into, layer, clips, outer, z !== null)
    }
  }

  /** 透明度、旋轉要包一個群組，裡面自成一層 */
  function place(node: Element, style: CSSStyleDeclaration, into: SVGElement, layer: Layer, clips: Clip[], outer: Outer, ownLayer: boolean) {
    const turn = turnOf(style)
    const alpha = Number(style.opacity || 1)
    const grouped = !!turn || alpha < 1
    const target = grouped ? el('g', { opacity: alpha < 1 ? alpha : undefined }) : into
    if (grouped) into.appendChild(target)
    const work = () => {
      if (!grouped && !ownLayer) return paint(node, style, target, layer, clips, outer)
      const own: Layer = { base: target, items: [] }
      paint(node, style, target, own, [], outer)
      flush(own)
    }
    if (turn) {
      const [ox, oy] = (style.transformOrigin || '0 0').split(' ').map(parseFloat)
      straightened(node as HTMLElement, () => {
        const box = boxOf(node.getBoundingClientRect())
        target.setAttribute('transform', matrixAttr(turn, box.x + (ox || 0), box.y + (oy || 0)))
        work()
      })
    } else {
      work()
    }
    if (grouped && !target.hasChildNodes()) target.remove()
  }

  /** 排隊的依 z-index 畫，一樣的照文件順序 */
  function flush(layer: Layer) {
    while (layer.items.length) {
      const next = layer.items.reduce((a, b) => (b.z - a.z || (a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? 1 : -1)) < 0 ? b : a)
      layer.items.splice(layer.items.indexOf(next), 1)
      next.paint()
    }
    if (!layer.under?.hasChildNodes()) layer.under?.remove()
  }

  /** 一個元素：自己的底色與框線，再來是內容 */
  function paint(node: Element, style: CSSStyleDeclaration, into: SVGElement, layer: Layer, clips: Clip[], outer: Outer) {
    const rect = node.getBoundingClientRect()
    const hidden = isHidden(style)
    if (isIcon(node)) {
      const icon = hidden ? null : iconPart(node as HTMLElement, style, at, measure)
      if (icon) into.appendChild(icon)
      return
    }

    // 表格：合併框線的另外畫；沒有合併的，列與群組的框線瀏覽器不畫
    const table = /^table(?!-caption)/.test(style.display)
    const collapsed = table && style.borderCollapse === 'collapse'
    const framed = !collapsed && !(table && /row|group|column/.test(style.display))
    // 換行的行內元素（有底色的字）一行一塊
    const rects = style.display === 'inline' && node.getClientRects ? [...node.getClientRects()] : [rect]
    const faces = hidden || node === root || isNativeFace(node, style) ? [] : (rects.length ? rects : [rect]).map((r) => paintBox(style, boxOf(r), into, addDef, framed))
    const box = boxOf(rect)
    const grid = collapsed && !outer.grid ? [] : outer.grid
    if (collapsed && !hidden) {
      if (/sticky|absolute/.test(style.position)) {
        // 固定的欄位最後才畫，會蓋住已經畫好的線：連同整列的線在它的範圍裡再畫一次
        const row = node.parentElement!
        paintGridLines(getComputedStyle(row), boxOf(row.getBoundingClientRect()), into, addDef, box)
        paintGridLines(style, box, into, addDef)
      } else {
        grid!.push(() => paintGridLines(style, box, into, addDef))
      }
    }
    if (!layer.under) {
      layer.under = el('g')
      into.appendChild(layer.under)
    }

    if (node instanceof SVGSVGElement) {
      const inner = contentBox(style, box)
      // 跟瀏覽器一樣對齊到整數，細線才不會糊掉
      const copy = inner.width > 0 && inner.height > 0 ? svgs.copy(node, { ...inner, x: Math.round(inner.x), y: Math.round(inner.y) }) : null
      if (copy) into.appendChild(copy)
      embedded.splice(0).forEach((child) => visit(child, into, layer, clips, { decoration: '', arranged: false }))
      return
    }
    if (node instanceof HTMLCanvasElement || node instanceof HTMLImageElement) {
      const inner = contentBox(style, box)
      // 跨來源圖片畫過的 canvas 讀不出來：略過這一層
      const url = hidden || !(inner.width > 0) || !(inner.height > 0) ? null : pictureUrl(node, inner.width, inner.height)
      if (url) into.appendChild(imageElement(url, inner))
      return
    }
    const control = controlParts(node, style, box, measure)
    if (control) {
      if (!hidden) into.append(...control.filter((part) => part !== null))
      return
    }
    if (style.display === 'list-item' && !hidden) {
      const marker = markerPart(node, style, box, measure)
      if (marker) into.appendChild(marker)
    }

    const cut = cutOf(node as HTMLElement, style, rect) ?? (isInline(style) ? outer.cut : undefined)
    const [pad, padRadii] = faces.length ? insideBorder(faces[0].box, faces[0].radii, faces[0].borders) : [box, null]
    let content = into
    if (clipsContent(style) && cutsOff(node as HTMLElement, pad, !!padRadii?.some(([r]) => r > 0), !!cut)) {
      const clip = el('clipPath')
      clip.appendChild(padRadii ? roundRect(pad, padRadii) : el('rect', { ...pad }))
      const entry = { node, id: addDef(clip) }
      clips = [...clips, entry]
      content = openClips(into, [entry])
    }
    paintContent(node, style, content, layer, clips, {
      cut,
      decoration: style.textDecorationLine && style.textDecorationLine !== 'none' ? style.textDecorationLine : isInline(style) ? outer.decoration : '',
      arranged: /flex|grid/.test(style.display),
      grid,
    })
    if (grid && !outer.grid) grid.forEach((line) => line())
    if (content !== into && !content.hasChildNodes()) content.remove()
  }

  function paintContent(node: Element, style: CSSStyleDeclaration, into: SVGElement, layer: Layer, clips: Clip[], outer: Outer) {
    // 收合的 <details>：內容還在，只是瀏覽器不畫
    const closed = node instanceof HTMLDetailsElement && !node.open
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (isHidden(style) || closed) continue
        if (/^(vertical|sideways)/.test(style.writingMode ?? '')) {
          into.append(...verticalText(child as Text, style, measure, at))
          continue
        }
        for (const run of textRuns(child as Text, style, measure, outer.cut)) {
          const text = textElement(run, style, at, outer.decoration)
          if (text) into.appendChild(text)
        }
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (!closed || (child as Element).tagName === 'SUMMARY') visit(child as Element, into, layer, clips, outer)
      }
    }
  }

  /** 內容真的有超出來才裁切：檔案乾淨，貼進簡報後也比較好拆開來改 */
  function cutsOff(node: HTMLElement, pad: Box, rounded: boolean, ellipsis: boolean): boolean {
    const kids = [...node.children]
    // 截短的文字已經換成省略號，不會超出來
    if (ellipsis && kids.every((c) => isInline(getComputedStyle(c)))) return false
    if (rounded && kids.length) return true
    if (node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1) return true
    return kids.some((c) => {
      const b = boxOf(c.getBoundingClientRect())
      return b.x < pad.x - 0.5 || b.y < pad.y - 0.5 || b.x + b.width > pad.x + pad.width + 0.5 || b.y + b.height > pad.y + pad.height + 0.5
    })
  }

  /** 這個元素的文字放不下、結尾是省略號（truncate、line-clamp）：回傳要截在哪裡 */
  function cutOf(node: HTMLElement, style: CSSStyleDeclaration, rect: DOMRect): Cut | undefined {
    const inner = contentBox(style, { x: rect.left, y: rect.top, width: rect.width, height: rect.height })
    const right = inner.x + inner.width
    if (Number(style.webkitLineClamp) > 0) {
      if (node.scrollHeight <= node.clientHeight + 1) return undefined
      const bottom = inner.y + inner.height
      return { right, bottom, lastLine: bottom - (parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2), done: false }
    }
    if (style.textOverflow !== 'ellipsis' || !clipsContent(style) || !/^(nowrap|pre)$/.test(style.whiteSpace)) return undefined
    const range = document.createRange()
    range.selectNodeContents(node)
    const all = range.getBoundingClientRect?.()
    return all && all.right > right + 0.02 ? { right, done: false } : undefined
  }

  // 區域自己的底色是整張圖的底色，框線不畫
  const layer: Layer = { base: out, items: [] }
  paint(root, getComputedStyle(root), out, layer, [], { decoration: '', arranged: false })
  flush(layer)
  settleIds(out, defs, svgs.piece)
  return { out, width, height }
}

/** 屬性裡引用到的 id：url(#id)、href="#id" */
const REFERENCE = /url\(#([^)]+)\)|^#(.+)$/g

/**
 * 整理 id：引用到別張圖裡的漸層、標記時一起搬過來；換成不會撞名的名字（同一頁放好幾張匯出的 SVG 時才不會互相蓋掉）；沒人用的拿掉
 */
function settleIds(out: SVGSVGElement, defs: SVGDefsElement, copy: (node: Element) => SVGElement[]) {
  const each = (visit: (node: Element, name: string, value: string) => void) => {
    for (const node of out.querySelectorAll('*')) for (const { name, value } of [...node.attributes]) if (value.includes('#')) visit(node, name, value)
  }
  const used = new Set<string>()
  const collect = () => each((_, name, value) => {
    if (/^(fill|stroke|stop-color|flood-color)$/.test(name) && value.startsWith('#')) return // 顏色的 #
    for (const m of value.matchAll(REFERENCE)) used.add(m[1] ?? m[2])
  })
  collect()
  // 搬過來的東西可能又引用到別的
  for (let round = 0; round < 3; round++) {
    const known = new Set([...out.querySelectorAll('[id]')].map((node) => node.id))
    const lost = [...used].filter((id) => !known.has(id)).map((id) => document.getElementById(id)).filter((node) => node instanceof SVGElement)
    if (!lost.length) break
    lost.forEach((node) => copy(node).forEach((piece) => {
      piece.id = node.id
      defs.appendChild(piece)
    }))
    collect()
  }
  const prefix = `chpt-${Math.random().toString(36).slice(2, 8)}-`
  const names = new Map([...used].map((id, i) => [id, `${prefix}${i + 1}`]))
  for (const node of out.querySelectorAll('[id]')) {
    const name = names.get(node.id)
    if (name) node.id = name
    else node.removeAttribute('id')
  }
  each((node, name, value) => {
    if (/^(fill|stroke|stop-color|flood-color)$/.test(name) && value.startsWith('#')) return
    const next = value.replace(REFERENCE, (all, url: string | undefined, href: string | undefined) => {
      const to = names.get(url ?? href ?? '')
      return !to ? all : url ? `url(#${to})` : `#${to}`
    })
    if (next !== value) node.setAttributeNS(node.getAttributeNode(name)!.namespaceURI, name, next)
  })
  if (!defs.hasChildNodes()) defs.remove()
}

/** 控制字元不能出現在 XML 裡（有一個整份檔案就打不開） */
const serialize = (out: SVGSVGElement) => new XMLSerializer().serializeToString(out).replace(/[^\P{Cc}\t\n\r]/gu, '')

/**
 * 把一塊 HTML 區域（或單獨一個 <svg>）轉成獨立的 SVG 字串（純 SVG，不含 foreignObject）。
 * 回傳的 width / height 是 CSS px（不含倍率）。
 */
export function elementToSvg(root: HTMLElement | SVGSVGElement, options: ChartExportOptions = {}): { svg: string; width: number; height: number } {
  const { out, width, height } = draw(root, options)
  return { svg: serialize(out), width, height }
}

/** SVG 字串 → PNG Blob（瀏覽器專用）。整張超過瀏覽器畫布的上限時（攤開的長表格）自動降低倍率 */
export async function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('failed to render SVG'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    // 每種瀏覽器的上限都不一樣（手機小很多）：超過時拿到的是 null，縮小一點再試
    for (let k = scale, tries = 0; tries < 12; tries++, k *= 0.75) {
      canvas.width = Math.max(1, Math.round(width * k))
      canvas.height = Math.max(1, Math.round(height * k))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas 2d context unavailable')
      ctx.scale(k, k)
      ctx.drawImage(img, 0, 0, width, height)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (blob) return blob
    }
    throw new Error('canvas.toBlob returned null')
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** 把一塊區域匯出成 PNG 或 SVG 的 Blob */
export async function exportChart(root: HTMLElement | SVGSVGElement, format: ChartExportFormat, options: ChartExportOptions = {}): Promise<Blob> {
  // 畫面在第一個 await 之前就讀完，呼叫的人可以馬上還原暫時改的樣式
  const { out, width, height } = draw(root, options)
  if (options.embedFonts ?? format === 'png') {
    const faces = await fontFaces(fontUses(out))
    if (faces) {
      const style = el('style')
      style.textContent = faces
      out.prepend(style)
    }
  }
  const svg = serialize(out)
  if (format === 'svg') return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  return svgToPng(svg, width, height, options.scale ?? 2)
}

export interface CsvColumn {
  key: string
  title?: string
}

/** 一格的 CSV 寫法：含逗號、引號、換行時加引號；避免被試算表當成公式（CSV injection） */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let s = value instanceof Date ? value.toISOString() : String(value)
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** 資料列 → CSV 字串（不含 BOM）。不給 columns 時用第一列的欄位 */
export function toCsv(rows: Record<string, unknown>[], columns?: CsvColumn[]): string {
  const cols: CsvColumn[] = columns ?? Object.keys(rows[0] ?? {}).map((key) => ({ key }))
  const head = cols.map((c) => csvCell(c.title ?? c.key)).join(',')
  const body = rows.map((r) => cols.map((c) => csvCell(r[c.key])).join(','))
  return [head, ...body].join('\r\n')
}

/** CSV Blob：加上 UTF-8 BOM，Excel 才不會把中文讀成亂碼 */
export function csvBlob(rows: Record<string, unknown>[], columns?: CsvColumn[]): Blob {
  return new Blob(['﻿', toCsv(rows, columns)], { type: 'text/csv;charset=utf-8' })
}

/** 觸發瀏覽器下載（實作在 shared/download，這裡保留匯出相容） */
export { downloadBlob } from '../../shared/download'
