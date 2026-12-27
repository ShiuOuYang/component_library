import { flushPromises } from '@vue/test-utils'
import { vi } from 'vitest'
import { mouse } from './plotMouse'
import { CHART_SAMPLES } from './samples'

/** 跨圖表的測試共用：圖上可以指的地方、像瀏覽器一樣移動滑鼠、抄下畫面 */

const classOf = (e: Element): string => e.getAttribute('class') ?? ''
/** 改過的 background，jsdom 會把拆開的每一項也印出來；剛建立的只印一項 */
function styleOf(value: string): string {
  const parts = value.split(/; ?/)
  return (parts.some((p) => p.startsWith('background:')) ? parts.filter((p) => !p.startsWith('background-')) : parts).sort().join('; ')
}
/** 屬性與樣式的先後順序、空的 style 跟更新過幾次有關，不影響畫面：都排序過，空的不寫。不看 el.style：jsdom 解析樣式很慢 */
function attrsOf(e: Element): string {
  const out: string[] = []
  for (const { name, value } of e.attributes) {
    if (!name.startsWith('aria-value') && !(name === 'style' && !value)) out.push(` ${name}="${name === 'style' ? styleOf(value) : value.replace(/[<>"]/g, '·')}"`)
  }
  return out.sort().join('')
}
function draw(n: Node): string {
  if (n.nodeType === Node.TEXT_NODE) return (n as Text).data.replace(/</g, '&lt;')
  if (n.nodeType !== Node.ELEMENT_NODE) return ''
  const e = n as Element
  // 框選用的那一層是透明的，空的群組也看不到
  if (/(^| )(sr-only|brush-layer)( |$)/.test(classOf(e))) return ''
  let inside = ''
  for (let c = e.firstChild; c; c = c.nextSibling) inside += draw(c)
  if (!inside && e.tagName === 'g') return ''
  return `<${e.tagName}${attrsOf(e)}>${inside}</${e.tagName}>`
}

/** 上一次抄下來的畫面；DOM 沒動過就不用重抄 */
let shot: { el: Element; html: string; stale: boolean; watch: MutationObserver } | null = null
export function forgetLook(): void {
  shot?.watch.disconnect()
  shot = null
}
/** 畫面：提示框、強調、變灰都算。只給螢幕閱讀器的（隱藏文字、滑桿的值）停在最後看的地方沒關係 */
export function look(el: Element): string {
  if (shot?.el !== el) {
    forgetLook()
    const fresh = { el, html: '', stale: true, watch: new MutationObserver(() => (fresh.stale = true)) }
    fresh.watch.observe(el, { subtree: true, childList: true, attributes: true, characterData: true })
    shot = fresh
  }
  if (shot.watch.takeRecords().length) shot.stale = true
  if (shot.stale) {
    // useId 的編號跟掛載過幾次有關
    const ids: string[] = []
    shot.html = draw(el).replace(/\bv-\d+\b/g, (id) => `v-${ids.includes(id) ? ids.indexOf(id) : ids.push(id) - 1}`)
    shot.stale = false
  }
  return shot.html
}

/** 圖形的中間（jsdom 沒有排版，用 SVG 屬性與外層的 translate 算） */
export function centre(el: Element): [number, number] {
  const n = (a: string) => Number(el.getAttribute(a)) || 0
  let x = n('cx') || n('x') + n('width') / 2 || (n('x1') + n('x2')) / 2
  let y = n('cy') || n('y') + n('height') / 2 || (n('y1') + n('y2')) / 2
  for (let e: Element | null = el; e && e.tagName !== 'svg'; e = e.parentElement) {
    const t = /translate\(\s*([-\d.]+)(?:[ ,]+([-\d.]+))?/.exec(e.getAttribute('transform') ?? '')
    if (t) [x, y] = [x + Number(t[1]), y + Number(t[2] ?? 0)]
  }
  return [x, y]
}

/** 同一種元素（一百根長條）只要驗一個 */
export const kindOf = (e: Element) => `${e.tagName} ${classOf(e)} ${[...e.attributes].filter((a) => a.name.startsWith('data-') && !a.name.startsWith('data-v-')).map((a) => a.name)}`

/** 用位置找資料的圖：滑到哪裡一定有東西 */
export const AT: Record<string, (el: Element) => [target: Element, x: number, y: number]> = {
  EventDropChart: (el) => [el.querySelector('[data-hit]')!, ...centre(el.querySelector('[data-event]')!)],
  HexbinChart: (el) => [el.querySelector('[data-overlay]')!, 320, 60],
  MarginalScatterChart: (el) => [el.querySelector('[data-hit]')!, ...centre(el.querySelector('[data-point]')!)],
  ReliabilityGrowthChart: (el) => [el.querySelector('[data-hover-area]')!, 490, 140],
  ScatterChart: (el) => [el.querySelector('rect.cursor-crosshair')!, 524, 30],
  StatusScatterMap: (el) => [el.querySelector('.ssm-surface')!, 148, 148],
  WaferMap: (el) => [el.querySelector('.wafer-hit')!, 140, 60],
}

export const EXTRA: Record<string, Record<string, unknown>> = {
  // 數值預設寫在圓的中間，不另外開提示框
  PieChart: { showCenter: false },
  // 要知道資料畫在哪裡才滑得到
  StatusScatterMap: { width: 400, height: 400, xDomain: [0, 100], yDomain: [0, 100] },
}

/** 預設關著的功能全部打開（選取、比較、排序、明細表…） */
export function allOn(name: string): Record<string, unknown> {
  const { component, props } = CHART_SAMPLES.find((s) => s.name === name)!
  const on: Record<string, unknown> = {}
  for (const [key, def] of Object.entries((component as { props: Record<string, { type: unknown; default?: unknown }> }).props)) {
    if (key in props) continue
    const types = [def.type].flat()
    if (types.includes(Boolean) && def.default === false && !/^(auto|include|loading|readonly|clustered|directed|flip|reverse|limit)/.test(key)) on[key] = true
    else if (key === 'selectable' && types.includes(String)) on[key] = 'multiple'
  }
  return on
}

/** 沒有「滑過」：點選才有內容，或原本就都寫在圖上 */
export const NO_HOVER = ['AbcXyzChart', 'CapabilitySummaryChart', 'GaugeChart', 'MetricTreeChart']

/** 不要進場動畫：不然畫面自己會變 */
export function reduceMotion(): void {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ matches: query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList)
}

/** 看得到的內建提示框 */
export const tips = (el: Element) => [...el.querySelectorAll<HTMLElement>('[data-tooltip]')].filter((e) => e.style.display !== 'none')

/** 滑鼠：移到別的元素時，事件的順序與範圍跟瀏覽器一樣（外層沒離開就不送，enter／leave 不往外傳，已經拿掉的元素收不到） */
export function cursor() {
  let path: Element[] = []
  return async (to: Element, at: [number, number]) => {
    const into: Element[] = []
    for (let e: Element | null = to; e; e = e.parentElement) into.push(e)
    const left = path.filter((e) => e.isConnected && !into.includes(e))
    if (left.length) mouse(left[0], 'mouseout', ...at)
    for (const e of left) mouse(e, 'mouseleave', ...at, { bubbles: false })
    mouse(to, 'mouseover', ...at)
    for (const e of [...into].reverse()) if (!path.includes(e)) mouse(e, 'mouseenter', ...at, { bubbles: false })
    mouse(to, 'mousemove', ...at)
    path = into
    await flushPromises()
  }
}

export interface Spot {
  target: Element
  at: [number, number]
}
/** 滑鼠指得到的最裡層元素，附上中間的位置。每一種挑兩個：第一個與中間那個；要挑別的給 pick */
export function oneOfEach(el: Element, pick = (list: Element[]) => [list[0], list[list.length >> 1]]): Spot[] {
  const kinds = new Map<string, Element[]>()
  const visit = (e: Element) => {
    if (/^(title|defs)$/.test(e.tagName) || /(^| )(sr-only|pointer-events-none)( |$)/.test(classOf(e))) return
    if (e.getAttribute('pointer-events') === 'none' || e.getAttribute('style')?.includes('display: none')) return
    const inside = [...e.children].filter((c) => c.tagName !== 'title')
    if (inside.length) return inside.forEach(visit)
    const kind = kindOf(e)
    kinds.set(kind, [...(kinds.get(kind) ?? []), e])
  }
  ;[...el.children].forEach(visit)
  return [...kinds.values()].flatMap((list) => [...new Set(pick(list))]).map((target) => ({ target, at: centre(target) }))
}

/** 圖上可以指的地方，連同用位置找資料的（放最前面） */
export function spotsOf(name: string, el: Element): Spot[] {
  const spots = oneOfEach(el)
  if (!AT[name]) return spots
  const [target, x, y] = AT[name](el)
  return [{ target, at: [x, y] }, ...spots]
}
/** 每一個都一樣時，同一種只要驗中間那個：回傳是 spotsOf 的第幾個 */
export function onePerKind(name: string, spots: Spot[]): number[] {
  const kinds = spots.map((s) => kindOf(s.target))
  return [...kinds.keys()].filter((k) => (AT[name] && k === 0) || kinds.lastIndexOf(kinds[k]) === k)
}
