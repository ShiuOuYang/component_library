/**
 * 看得到的範圍：螢幕鍵盤打開時，扣掉被它蓋住的部分
 *
 * 手機、平板打字時，鍵盤蓋住畫面的下半部，但 `position: fixed`、`100vh`、`window.innerHeight` 都不會跟著變小
 * （iPhone、iPad 一直是這樣，Android 從 Chrome 108 起也是）：置中的對話框，下半截——多半就是「確定」——在鍵盤後面。
 * 只有 `window.visualViewport` 知道現在看得到哪一塊。
 *
 * - 蓋滿畫面的外層、固定在畫面上的訊息：加 `v-above-keyboard`，鍵盤打開時自動讓開
 * - 自己算位置的（提示框、選單）：上下緣用 `visibleArea()`，不用 `window.innerHeight`
 * - 跟著輸入框的清單：`v-stay-in-view` 會呼叫 `bringAboveKeyboard()` 捲上來
 *
 * 用兩根手指放大時不跟著移動：放大的人自己會移動畫面，浮層跟著跑反而永遠看不到另一邊。
 */
import { onBeforeUnmount, onMounted, shallowRef, type Directive, type Ref } from 'vue'
import { canScroll } from './touchDrag'

/** 上下緣跟 `getBoundingClientRect()`、`position: fixed` 用同一個座標 */
interface VisibleArea {
  top: number
  bottom: number
  /** 螢幕鍵盤打開著 */
  keyboard: boolean
}

/** 少了這麼多才是鍵盤（px）：網址列收合、放大時的誤差都沒有這麼大 */
const KEYBOARD = 40
/** 只剩這麼高時（橫拿手機），標題、按鈕跟內容一起捲，見 styles/components.css */
const CRAMPED = 260
/** 捲到看得到的地方時，離邊緣多遠 */
const GAP = 8
/** 清單旁邊的輸入框留多高在畫面裡：最大的輸入框 */
const FIELD = 56

/** 只剩一小條：固定的標題、按鈕會把內容擠到一格都看不到 */
export const isCramped = ({ top, bottom, keyboard }: VisibleArea): boolean => keyboard && bottom - top < CRAMPED

export function visibleArea(): VisibleArea {
  const view = window.visualViewport
  if (view) {
    /** 沒放大的話看得到多高 */
    const seen = view.height * view.scale
    if (document.documentElement.clientHeight - seen > KEYBOARD) {
      const top = view.scale > 1.01 ? 0 : view.offsetTop
      return { top, bottom: top + seen, keyboard: true }
    }
  }
  return { top: 0, bottom: window.innerHeight, keyboard: false }
}

type Watcher = (area: VisibleArea, resized: boolean) => void
const watchers = new Set<Watcher>()
let typing = false

function onChange(event: Event): void {
  const area = visibleArea()
  // 跟鍵盤無關的（桌機拉視窗、放大）不用管
  if (!area.keyboard && !typing) return
  typing = area.keyboard
  for (const run of [...watchers]) run(area, event.type === 'resize')
}

/** 鍵盤打開、收起（`resized`），或是畫面在鍵盤上面移動時呼叫；回傳停止的函式 */
export function onVisibleArea(run: Watcher): () => void {
  const view = window.visualViewport
  if (!view) return () => {}
  if (!watchers.size) {
    typing = visibleArea().keyboard
    view.addEventListener('resize', onChange)
    view.addEventListener('scroll', onChange)
  }
  watchers.add(run)
  return () => {
    watchers.delete(run)
    if (watchers.size) return
    view.removeEventListener('resize', onChange)
    view.removeEventListener('scroll', onChange)
  }
}

/** 現在看得到的範圍；只有鍵盤打開著的時候才會變 */
export function useVisibleArea(): Readonly<Ref<VisibleArea>> {
  const area = shallowRef<VisibleArea>({ top: 0, bottom: 0, keyboard: false })
  let stop: (() => void) | undefined
  onMounted(() => {
    area.value = visibleArea()
    stop = onVisibleArea((now) => (area.value = now))
  })
  onBeforeUnmount(() => stop?.())
  return area
}

/** 這個元素外面可以上下捲的每一層，由內往外；裡面固定在畫面上的，外面的捲了也不會動 */
function scrollersAround(el: Element): (Element | Window)[] {
  const found: (Element | Window)[] = []
  for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
    if (node !== el && canScroll(node, 'y', false)) found.push(node)
    if (getComputedStyle(node).position === 'fixed') return found
  }
  // 打開對話框時頁面是鎖住的
  if (!/hidden|clip/.test(getComputedStyle(document.body).overflowY)) found.push(window)
  return found
}

/** 在這一層裡看得到的上下緣 */
function edgesIn(scroller: Element | Window, { top, bottom }: VisibleArea): [number, number] {
  if (scroller === window) return [top, bottom]
  const box = (scroller as Element).getBoundingClientRect()
  return [Math.max(top, box.top), Math.min(bottom, box.bottom)]
}

/** 跟著輸入框的清單被鍵盤蓋住：捲上來，旁邊的輸入框也留在看得到的地方 */
export function bringAboveKeyboard(panel: HTMLElement): void {
  const area = visibleArea()
  if (!area.keyboard || !panel.offsetHeight) return
  for (const scroller of scrollersAround(panel)) {
    const [top, bottom] = edgesIn(scroller, area)
    const list = panel.getBoundingClientRect()
    const host = panel.parentElement!.getBoundingClientRect()
    const below = list.bottom + GAP - bottom
    const above = top + GAP - list.top
    let by = 0
    if (below > 0) by = Math.max(0, Math.min(below, Math.max(host.top, list.top - FIELD) - GAP - top))
    else if (above > 0) by = -Math.max(0, Math.min(above, bottom - GAP - Math.min(host.bottom, list.bottom + FIELD)))
    if (by) scroller.scrollBy({ top: by, behavior: 'instant' })
  }
}

/** 鍵盤打開時（或清單打開時鍵盤已經開著）把清單捲上來；回傳停止的函式 */
export function keepAboveKeyboard(panel: HTMLElement): () => void {
  const update = (area: VisibleArea, resized: boolean) => {
    // 等外面的對話框縮到鍵盤上面、清單排好之後才量得準
    if (resized && area.keyboard) requestAnimationFrame(() => bringAboveKeyboard(panel))
  }
  update(visibleArea(), true)
  return onVisibleArea(update)
}

/** 對話框變矮以後，正在打的那一格可能捲到看不到的地方 */
export function revealField(box: HTMLElement): void {
  const area = visibleArea()
  const field = document.activeElement
  if (!field || !box.contains(field)) return
  for (const scroller of scrollersAround(field)) {
    if (scroller === window || !box.contains(scroller as Element)) return
    const [top, bottom] = edgesIn(scroller, area)
    const at = field.getBoundingClientRect()
    const above = at.top - GAP - top
    if (above < 0) scroller.scrollBy({ top: above, behavior: 'instant' })
    else if (at.bottom + GAP > bottom) scroller.scrollBy({ top: Math.min(at.bottom + GAP - bottom, above), behavior: 'instant' })
  }
}

interface Kept {
  /** 自己原本的外距 */
  own: { top: string; bottom: string } | null
  stop: () => void
}
const boxes = new WeakMap<HTMLElement, Kept>()
const px = (value: string) => parseFloat(value) || 0

function fit(el: HTMLElement, area = visibleArea()): void {
  const kept = boxes.get(el)
  if (!kept) return
  if (!area.keyboard) {
    if (kept.own) {
      el.style.marginTop = kept.own.top
      el.style.marginBottom = kept.own.bottom
      el.removeAttribute('data-cramped')
      kept.own = null
    }
    return
  }
  const style = getComputedStyle(el)
  if (style.position !== 'fixed') return
  kept.own ??= { top: el.style.marginTop, bottom: el.style.marginBottom }
  // position: fixed 的底：從自己的位置推回來，網址列收合時跟 documentElement.clientHeight 不一樣
  const floor = el.getBoundingClientRect().bottom + px(style.marginBottom) + px(style.bottom)
  el.style.marginTop = `${px(kept.own.top) + area.top}px`
  el.style.marginBottom = `${px(kept.own.bottom) + Math.max(0, floor - area.bottom)}px`
  el.toggleAttribute('data-cramped', isCramped(area))
}

/**
 * v-above-keyboard — `position: fixed` 的元素，螢幕鍵盤打開時縮到（移到）鍵盤上面看得到的地方，收起來就還原
 *
 * ```vue
 * <div v-above-keyboard class="fixed inset-0 flex items-center justify-center p-4">
 *   <div class="fixed inset-0 bg-black/50" />
 *   <form class="relative max-h-full overflow-y-auto …">…</form>
 * </div>
 * ```
 *
 * - 用外距讓開：`inset-0` 的變矮，貼在底部的往上移，貼在頂部的跟著看得到的地方走
 * - 遮罩寫 `fixed`（不是 `absolute`），才不會跟著變矮；裡面的面板高度不要超過 100%
 * - 正在打的那一格留在看得到的地方
 */
export const vAboveKeyboard: Directive<HTMLElement> = {
  mounted(el) {
    const stop = onVisibleArea((area, resized) => {
      fit(el, area)
      if (resized && area.keyboard) revealField(el)
    })
    boxes.set(el, { own: null, stop })
    fit(el)
  },
  beforeUnmount(el) {
    boxes.get(el)?.stop()
    boxes.delete(el)
  },
}
