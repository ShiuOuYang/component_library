/**
 * v-uncover-focus — 固定在邊上的表頭、首欄、底列，不蓋住有焦點的東西
 *
 * 用鍵盤走到捲動區的邊緣時，瀏覽器只看「在不在捲動範圍裡」，不知道那裡還黏著一排表頭或按鈕：
 * 焦點停在它們底下，看不到框線，也不知道按下去會按到什麼（WCAG 2.4.11）。
 * 焦點一到就看它的上下左右有沒有被固定的東西蓋住，蓋住多少就捲開多少。
 *
 * - 加在捲動區上：管裡面固定的表頭、首欄、合計列；加在固定的那一列上：管它自己
 * - 只看鍵盤移過來的焦點。用滑鼠、手指點的本來就看得到，捲了反而會讓點的東西從底下跑掉
 * - 比剩下的空間還大的（整張圖）不動：怎麼捲都有一邊被蓋住
 * - v-uncover-focus="false" 不管（表頭是不是固定由 prop 決定的元件）
 *
 * ⚠️ 不能用 CSS 的 scroll-padding：焦點走到固定表頭「裡面」的按鈕時，瀏覽器以為它也要讓開，
 *    每按一次 Tab，頁面就自己往回捲一大段。
 */
import type { Directive } from 'vue'

const SIDES = ['top', 'bottom', 'left', 'right'] as const
type Side = (typeof SIDES)[number]
const isUpright = (side: Side): boolean => side === 'top' || side === 'bottom'

/** 捲開之後離固定的東西多遠：留給焦點框 */
const GAP = 4
/** 頁面設了平滑捲動：最多等這麼久，停下來再看一次 */
const SETTLE = 1000

const roots = new Set<Element>()

/** 是不是要讓開的那一列：裡面的 fixed 是浮層（選單、對話框），不算 */
const isBar = (el: Element): boolean =>
  roots.has(el) || (getComputedStyle(el).position === 'sticky' && [...roots].some((root) => root.contains(el)))

/** 黏在哪幾邊；沒有固定就是空的 */
function sidesOf(el: Element): Side[] {
  const style = getComputedStyle(el)
  // sticky 沒寫的那幾邊是 auto
  if (style.position === 'sticky') return SIDES.filter((side) => !Number.isNaN(parseFloat(style[side])))
  if (style.position !== 'fixed') return []
  // fixed 四邊都有數字：看它靠近上面還是下面
  const { top, bottom } = el.getBoundingClientRect()
  return [top + bottom < window.innerHeight ? 'top' : 'bottom']
}

interface Cover {
  bar: Element
  side: Side
  /** 蓋住多少（px） */
  by: number
}

/** (x, y) 上面蓋著 el 的那些固定的東西 */
function coversAt(x: number, y: number, el: Element): Cover[] {
  const covers: Cover[] = []
  const at = el.getBoundingClientRect()
  const hit = document.elementFromPoint(x, y)
  if (!hit || el.contains(hit)) return covers
  for (let bar: Element | null = hit; bar && !bar.contains(el); bar = bar.parentElement) {
    if (!isBar(bar)) continue
    // 自己也固定著的方向，怎麼捲都不會動（固定首欄裡的勾選框，左右捲沒有用）
    const held = new Set<boolean>()
    for (let own: Element | null = el; own && !own.contains(bar); own = own.parentElement) for (const side of sidesOf(own)) held.add(isUpright(side))
    const over = bar.getBoundingClientRect()
    const by = { top: over.bottom - at.top, bottom: at.bottom - over.top, left: over.right - at.left, right: at.right - over.left }
    for (const side of sidesOf(bar)) if (by[side] > 0 && !held.has(isUpright(side))) covers.push({ bar, side, by: by[side] })
  }
  return covers
}

/** 上下左右四邊有沒有被蓋住；同時蓋住好幾邊的先處理最少的 */
function coverOf(el: Element): Cover | undefined {
  const at = el.getBoundingClientRect()
  const [left, right] = [Math.max(at.left, 0), Math.min(at.right, window.innerWidth)]
  const [top, bottom] = [Math.max(at.top, 0), Math.min(at.bottom, window.innerHeight)]
  if (right - left < 1 || bottom - top < 1) return undefined
  const [x, y] = [(left + right) / 2, (top + bottom) / 2]
  const points = [[x, top + 1], [x, bottom - 1], [left + 1, y], [right - 1, y]]
  return points.flatMap(([px, py]) => coversAt(px, py, el)).sort((a, b) => a.by - b.by)[0]
}

/** 能往這個方向捲的外層，由內到外，最後是整頁 */
function scrollersOf(el: Element, upright: boolean): Element[] {
  const boxes: Element[] = []
  for (let box = el.parentElement; box && box !== document.body; box = box.parentElement) {
    const style = getComputedStyle(box)
    const more = upright ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth
    if (more > 0 && /auto|scroll/.test(upright ? style.overflowY : style.overflowX)) boxes.push(box)
  }
  return document.scrollingElement ? [...boxes, document.scrollingElement] : boxes
}

/** 看不見的輸入框（自訂外觀的勾選框、開關）：看的是外面那一格 */
function shownPart(el: Element): Element {
  const { width, height } = el.getBoundingClientRect()
  return width > 1 && height > 1 ? el : (el.closest('label') ?? el.parentElement ?? el)
}

function uncover(target: Element): void {
  const el = shownPart(target)
  // 上下、左右可能都要捲
  for (let i = 0; i < 3; i++) {
    const cover = coverOf(el)
    if (!cover) return
    const { bar, side, by } = cover
    const upright = isUpright(side)
    const fixed = getComputedStyle(bar).position === 'fixed'
    // sticky 只有它黏著的那一層捲得開；fixed 不跟著任何一層動，內層捲到底了就捲外層
    const boxes = fixed ? scrollersOf(el, upright) : scrollersOf(bar, upright).slice(0, 1)
    const own = el.getBoundingClientRect()
    const over = bar.getBoundingClientRect()
    const view = fixed || !boxes[0] ? window.innerHeight : upright ? boxes[0].clientHeight : boxes[0].clientWidth
    if (upright ? own.height > view - over.height : own.width > view - over.width) return
    const key = upright ? 'scrollTop' : 'scrollLeft'
    let rest = (side === 'top' || side === 'left' ? -1 : 1) * (by + GAP)
    for (const box of boxes) {
      const before = box[key]
      // 一定要立刻到位：慢慢捲的話，焦點會先出現在看不到的地方
      box.scrollTo({ [upright ? 'top' : 'left']: before + rest, behavior: 'instant' })
      rest -= box[key] - before
      if (Math.abs(rest) < 1) break
    }
  }
}

let frame = 0
/** 瀏覽器自己捲完再看：有的在送出 focusin 之前捲，有的之後 */
function look(el: Element, times: number): void {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    if (document.activeElement !== el) return
    uncover(el)
    if (times > 1) look(el, times - 1)
  })
}

/** 正在處理滑鼠按下：瀏覽器緊接著就給焦點 */
let pressing = false
function onPress(): void {
  pressing = true
  setTimeout(() => (pressing = false))
}

/** 頁面設了平滑捲動：停下來才知道焦點最後在哪裡。使用者自己捲了就不再管 */
let stopWaiting = (): void => {}
function waitForScroll(el: Element): void {
  const settled = () => {
    stopWaiting()
    look(el, 1)
  }
  const cancel = () => stopWaiting()
  const timer = setTimeout(cancel, SETTLE)
  const own = ['wheel', 'touchstart', 'pointerdown', 'keydown']
  stopWaiting = () => {
    clearTimeout(timer)
    document.removeEventListener('scrollend', settled, true)
    for (const type of own) document.removeEventListener(type, cancel, true)
  }
  document.addEventListener('scrollend', settled, true)
  for (const type of own) document.addEventListener(type, cancel, { capture: true, passive: true })
}

function onFocus({ target }: FocusEvent): void {
  stopWaiting()
  if (pressing || !(target instanceof Element) || !target.matches(':focus-visible')) return
  look(target, 2)
  waitForScroll(target)
}

function toggle(el: Element, on: boolean): void {
  if (on === roots.has(el)) return
  if (on) {
    if (!roots.size) {
      document.addEventListener('focusin', onFocus)
      document.addEventListener('mousedown', onPress, true)
    }
    roots.add(el)
    return
  }
  roots.delete(el)
  if (roots.size) return
  document.removeEventListener('focusin', onFocus)
  document.removeEventListener('mousedown', onPress, true)
  stopWaiting()
  cancelAnimationFrame(frame)
}

export const vUncoverFocus: Directive<HTMLElement, boolean | undefined> = {
  mounted: (el, { value }) => toggle(el, value !== false),
  updated: (el, { value }) => toggle(el, value !== false),
  beforeUnmount: (el) => toggle(el, false),
}
