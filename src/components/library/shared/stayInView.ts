/**
 * v-stay-in-view — 用 CSS 定位的浮出面板，打開後整塊看得到
 *
 * 下拉選單、確認泡泡、階層選單都是 `absolute` 跟著觸發的按鈕。按鈕在畫面底部、對話框、表格、`overflow-hidden`
 * 的卡片裡時，面板有一截在畫面外、或被外面的框切掉：看不到、點不到，還會讓表格多出一條捲軸。打開後量一次：
 *
 * - CSS 寫的那一邊放不下就換到對面；兩邊都放不下就放大的那一邊，縮矮一點自己捲
 * - 左右超出畫面就往回移；比畫面還寬時靠左，看得到開頭
 * - 外面的框會切掉、或是被別的格子蓋住：改由瀏覽器畫在最上層（見 topLayer.ts），跟著觸發的按鈕走。
 *   舊瀏覽器（Chrome 109、Safari 16 …）沒有最上層，改用 `position: fixed`，一樣切不到
 * - 手機打字時鍵盤蓋住清單：先捲上來，輸入框也留著；還是放不下才縮矮
 *
 * ```vue
 * <div class="relative">
 *   <button type="button">…</button>
 *   <div v-if="open" v-stay-in-view class="absolute left-0 top-full z-dropdown mt-1 …">…</div>
 * </div>
 * ```
 *
 * - 位置照樣用 class 寫（`top-full mt-1`、`right-0`、`left-1/2 -translate-x-1/2`），那是第一選擇；外面要有一層 `relative`
 * - 寬度寫 `w-full` 的加 `.full`；`v-show` 的寫在 `v-show` 後面
 * - 面板裡還有自己捲的一塊時，面板用 `flex flex-col`、那一塊加 `min-h-0`，縮矮時才會是它在捲。
 *   隔了一層的（ChptPopover 的內容），中間那一層加 `data-fill`
 * - 面板的 `:style` 不要寫位置與高度，會被蓋掉
 */
import type { Directive } from 'vue'
import { clipsFrom, cross, innerBox, isHeld, type Box } from './clipBox'
import { placePanel, shiftIntoView, sideOf, type Side } from './placePanel'
import { canRaise, isRaised, leave, lower, raise } from './topLayer'
import { bringAboveKeyboard, onVisibleArea, visibleArea } from './visibleArea'

/** 面板照 CSS 擺在觸發元素的哪裡：進了最上層以後 CSS 的位置變成相對於整個畫面，靠這個算 */
interface Relation {
  side: Side | null
  /** 離觸發元素多遠；`side` 是 null 時是上緣差多少 */
  gap: number
  /** 沿著觸發元素的那一邊對齊哪裡，差多少 */
  align: 'start' | 'center' | 'end'
  offset: number
}

/** 由這裡管的樣式；關起來時還原 */
const OWN = ['position', 'left', 'top', 'right', 'bottom', 'width', 'margin', 'max-height', 'overflow-y', 'translate', 'transform-origin', 'opacity', 'pointer-events']

/** 觸發元素連續這麼多格沒動，就是停下來了 */
const STILL = 6
/** 打開後多看幾格：對話框、抽屜正在滑進來時就打開的（一進去就聚焦的搜尋框），停好之後要重新量 */
const SETTLE = 20
const EDGES = ['left', 'top', 'right', 'bottom'] as const

/** 換邊之後，開關動畫從靠近觸發元素的那一邊長出來 */
const ORIGIN: Record<Side, string> = { below: 'top', above: 'bottom', right: 'left', left: 'right' }

/** 空的就是拿掉 */
function set(el: HTMLElement, styles: Record<string, string>): void {
  for (const [name, value] of Object.entries(styles)) if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value)
}

/** 自己的 `-translate-x-1/2` 移了多少；開關動畫的縮放不算 */
function shiftOf(el: HTMLElement): [number, number] {
  const found = /^matrix(3d)?\((.+)\)$/.exec(getComputedStyle(el).transform)
  if (!found) return [0, 0]
  const values = found[2].split(',').map(Number)
  return found[1] ? [values[12], values[13]] : [values[4], values[5]]
}

/** 外面整個縮放過時，自己的 1px 在畫面上是多少 */
const scaleOf = (el: HTMLElement, r: Box): number => (el.offsetHeight && (r.bottom - r.top) / el.offsetHeight) || 1

/** 照 CSS 擺在畫面上的哪裡：開關動畫、這裡移的都不算 */
function cssBox(el: HTMLElement): Box {
  const parent = el.offsetParent as HTMLElement | null
  const [x, y] = shiftOf(el)
  let left = el.offsetLeft + x
  let top = el.offsetTop + y
  let k = 1
  if (parent) {
    const r = parent.getBoundingClientRect()
    k = scaleOf(parent, r)
    left = r.left + (left + parent.clientLeft - parent.scrollLeft) * k
    top = r.top + (top + parent.clientTop - parent.scrollTop) * k
  }
  return { left, top, right: left + el.offsetWidth * k, bottom: top + el.offsetHeight * k }
}

function relationOf(anchor: Box, panel: Box): Relation {
  const side = sideOf(anchor, panel)
  const across = side === 'right' || side === 'left'
  const gap = {
    below: panel.top - anchor.bottom,
    above: anchor.top - panel.bottom,
    right: panel.left - anchor.right,
    left: anchor.left - panel.right,
    none: panel.top - anchor.top,
  }[side ?? 'none']
  const start = across ? panel.top - anchor.top : panel.left - anchor.left
  const end = across ? panel.bottom - anchor.bottom : panel.right - anchor.right
  if (Math.abs(start) <= 1) return { side, gap, align: 'start', offset: start }
  if (Math.abs(end) <= 1) return { side, gap, align: 'end', offset: end }
  if (Math.abs(start + end) <= 2) return { side, gap, align: 'center', offset: (start + end) / 2 }
  return { side, gap, align: 'start', offset: start }
}

/** 這麼大的面板，照 CSS 會擺在哪裡 */
function boxAt({ side, gap, align, offset }: Relation, anchor: Box, width: number, height: number): Box {
  const along = (from: number, to: number, size: number) => offset + { start: from, center: (from + to - size) / 2, end: to - size }[align]
  let left: number
  let top: number
  if (side === 'right' || side === 'left') {
    left = side === 'right' ? anchor.right + gap : anchor.left - gap - width
    top = along(anchor.top, anchor.bottom, height)
  } else {
    left = along(anchor.left, anchor.right, width)
    top = side === 'below' ? anchor.bottom + gap : side === 'above' ? anchor.top - gap - height : anchor.top + gap
  }
  return { left, top, right: left + width, bottom: top + height }
}

const EVERYWHERE: Box = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }
/** 外面的框露出來的範圍 */
const clipOf = (clips: HTMLElement[]): Box => clips.reduce((area, clip) => cross(area, innerBox(clip)), EVERYWHERE)

const isInside = (box: Box, area: Box): boolean =>
  box.left >= area.left - 1 && box.right <= area.right + 1 && box.top >= area.top - 1 && box.bottom <= area.bottom + 1

/** 別的東西蓋在上面：固定欄、固定表頭每一格的 z-index 一樣，後面的格子會蓋住前面格子裡的面板 */
function isCovered(el: HTMLElement, box: Box): boolean {
  if (typeof document.elementFromPoint !== 'function') return false
  const parts = [0.1, 0.5, 0.9]
  return parts.some((x) =>
    parts.some((y) => {
      const hit = document.elementFromPoint(box.left + (box.right - box.left) * x, box.top + (box.bottom - box.top) * y)
      if (!hit || el.contains(hit)) return false
      // 提示、訊息本來就在上面
      for (let p: Element | null = hit; p && !p.contains(el); p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return false
      return true
    })
  )
}

interface Panel {
  /** 量一次，放到看得到的地方 */
  fit: () => void
  /** 不再跟著動；留在原來的地方（收起來的動畫還在播） */
  stop: () => void
}

function createPanel(el: HTMLElement, full: boolean): Panel {
  /** 打開著 */
  let isOpen = false
  /** 舊瀏覽器：改用 `position: fixed` 逃出外面的框 */
  let isFixed = false
  /** 面板跟著它：定位祖先 */
  let anchor!: HTMLElement
  let clips: HTMLElement[] = []
  let relation!: Relation
  let side: Side | null = null
  /** 還沒縮矮的高度 */
  let height = 0
  /** 自己的 `max-height`，與現在的上限 */
  let most = Infinity
  let limit = Infinity
  let scrolls = false
  /** 上一次看的時候，觸發元素在畫面上的哪裡 */
  let seen!: Box
  /** 面板在最上層的哪裡：`from` 是還沒往回移之前的左邊，`x`、`y` 是自己的 `-translate-x-1/2` */
  let spot = { from: 0, top: 0, width: 0, x: 0, y: 0 }
  let sizes = ''
  /** 打開前自己寫的樣式 */
  let own: Record<string, string> = {}
  let stops: (() => void)[] = []

  const sizesNow = () => [el.offsetWidth, el.offsetHeight, anchor.offsetWidth, anchor.offsetHeight].join()
  /** 不在原來的地方了：位置由這裡給，座標是整個畫面 */
  const isUp = () => isFixed || isRaised(el)

  /** 逃出外面的框；做不到（舊瀏覽器，而且外面有 transform）就照樣放著 */
  function lift(): boolean {
    if (canRaise()) return raise(el)
    isFixed = !isHeld(anchor)
    return isFixed
  }

  function open(): void {
    isOpen = true
    own = Object.fromEntries(OWN.map((name) => [name, el.style.getPropertyValue(name)]))
    const parent = el.offsetParent as HTMLElement | null
    anchor = parent ?? el.parentElement!
    clips = clipsFrom(anchor, !parent)
    const style = getComputedStyle(el)
    most = style.maxHeight.endsWith('px') ? parseFloat(style.maxHeight) : Infinity
    limit = Infinity
    scrolls = /auto|scroll/.test(style.overflowY)
    side = null
    relation = relationOf(anchor.getBoundingClientRect(), cssBox(el))
    listen()
    if (visibleArea().keyboard) bring()
  }

  function listen(): void {
    window.addEventListener('resize', fit)
    stops.push(() => window.removeEventListener('resize', fit))
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        if (sizes === sizesNow()) return
        const was = el.offsetHeight
        if (visibleArea().keyboard) bring()
        fit()
        if (el.offsetHeight === was) return
        // 換邊之後高度又變了：這一輪不能再通知，瀏覽器會當成錯誤，下一格再看
        observer.unobserve(el)
        requestAnimationFrame(() => isOpen && observer.observe(el))
      })
      observer.observe(el)
      observer.observe(anchor)
      stops.push(() => observer.disconnect())
    }
    stops.push(
      onVisibleArea((area, resized) => {
        // 等外面的對話框縮到鍵盤上面、清單排好之後才量得準
        if (resized) requestAnimationFrame(() => {
          if (!isOpen) return
          if (area.keyboard) bring()
          fit()
        })
      })
    )
  }

  /** 鍵盤蓋住清單：捲上來，整張清單都要看得到 */
  function bring(): void {
    bringAboveKeyboard(el, () => boxAt({ ...relation, side: side ?? relation.side }, anchor.getBoundingClientRect(), el.offsetWidth, Math.max(height, el.offsetHeight)))
  }

  function fit(): void {
    place()
  }

  function place(again = false): void {
    // 那一列換了位置：面板會被瀏覽器從最上層收走，重新來
    if (el.hasAttribute('data-top-layer') && !isRaised(el)) close()
    if (el.style.display === 'none' || el.classList.contains('hidden') || !el.offsetWidth) return close()
    if (!isOpen) open()

    const up = isUp()
    const a = anchor.getBoundingClientRect()
    const k = up ? 1 : scaleOf(anchor, a)
    // 靠近右緣時會被壓窄，先移到左邊量
    if (up) set(el, full ? { width: `${a.right - a.left}px` } : { left: '0px' })
    else relation = relationOf(a, cssBox(el))
    const width = el.offsetWidth * k
    // 縮矮的時候量不到原本多高，只知道還有更多：打開之後才載入的清單、圖片
    const isTight = limit < most && el.offsetHeight >= limit - 1
    height = isTight ? Math.max(height, el.offsetHeight + 1) : el.offsetHeight

    const area = visibleArea()
    const view = { left: 0, top: area.top, right: document.documentElement.clientWidth, bottom: area.bottom }
    const placed = placePanel({ anchor: a, panel: boxAt(relation, a, width, height * k), view, side })
    side = placed.side
    limit = Math.min(most, Math.floor(placed.room / k))
    set(el, {
      'max-height': `${limit}px`,
      'overflow-y': height > limit && !scrolls ? 'auto' : own['overflow-y'],
      'transform-origin': side && side !== relation.side ? ORIGIN[side] : own['transform-origin'],
    })
    const tall = Math.min(height, limit)
    // 換到比較寬的那一邊、裡面少了幾列：放寬上限以後才看得到真正的高度，再算一次
    if (!again && Math.abs(el.offsetHeight - tall) > 1) return place(true)
    const top = side === 'above' ? placed.y - tall * k : placed.y
    const box: Box = { left: placed.left, top, right: placed.left + width, bottom: top + tall * k }

    seen = a
    if (!up) {
      const css = cssBox(el)
      const x = Math.round((box.left - css.left) / k)
      const y = Math.round((box.top - css.top) / k)
      set(el, { translate: x || y ? `${x}px ${y}px` : '' })
      const fine = isInside(box, clipOf(clips)) && (sizes !== '' || !isCovered(el, box))
      sizes = sizesNow()
      if (fine || !lift()) return follow()
      set(el, { position: 'fixed', right: 'auto', bottom: 'auto', margin: '0', translate: '' })
      return fit()
    }

    const [x, y] = shiftOf(el)
    spot = { from: placed.from, top: box.top, width, x, y }
    show(a)
    sizes = sizesNow()
    follow()
  }

  /** 擺到 `spot`；觸發元素整個捲到框外面時藏起來，用透明的，焦點才不會不見 */
  function show(a: Box): void {
    const wide = document.documentElement.clientWidth
    const clip = clipOf(clips)
    const away = a.bottom <= clip.top || a.top >= clip.bottom || a.right < Math.max(0, clip.left) || a.left > Math.min(wide, clip.right)
    if (full) {
      set(el, { width: `${a.right - a.left}px` })
      // 有 `min-width` 的會比觸發元素寬
      spot.width = el.offsetWidth
    }
    set(el, {
      left: `${spot.from + shiftIntoView(spot.from, spot.from + spot.width, wide) - spot.x}px`,
      top: `${spot.top - spot.y}px`,
      opacity: away ? '0' : own.opacity,
      'pointer-events': away ? 'none' : own['pointer-events'],
    })
  }

  /**
   * 最上層的面板不會跟著頁面捲：觸發元素動了（捲動、上面多了一列、對話框被拖走）就跟過去，停下來再看要不要換邊。
   * 沒進最上層的會自己跟著走，只看打開後的這一下子
   */
  let frame = 0
  let still = 0
  let moved = false
  function follow(): void {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      if (!isOpen) return
      const up = isUp()
      if (el.hasAttribute('data-top-layer') && !up) return fit()
      const a = anchor.getBoundingClientRect()
      still++
      if (EDGES.some((edge) => a[edge] !== seen[edge])) {
        spot.from += a.left - seen.left
        spot.top += a.top - seen.top
        seen = a
        still = 0
        moved = true
        if (up) show(a)
      } else if (moved && still >= STILL) {
        moved = false
        sizes = ''
        return fit()
      } else if (!up && still >= SETTLE) return
      follow()
    })
  }

  function stop(): void {
    isOpen = false
    moved = false
    still = 0
    cancelAnimationFrame(frame)
    for (const run of stops) run()
    stops = []
  }

  function close(): void {
    if (!isOpen) return
    stop()
    lower(el)
    isFixed = false
    set(el, own)
    sizes = ''
    height = 0
  }

  return { fit, stop }
}

const panels = new WeakMap<HTMLElement, Panel>()

export const vStayInView: Directive<HTMLElement, void, 'full'> = {
  mounted(el, { modifiers }) {
    // 給樣式認的：表格的置中、不換行、按鈕排法不要套到面板裡
    el.setAttribute('data-floating', '')
    const panel = createPanel(el, !!modifiers.full)
    panels.set(el, panel)
    panel.fit()
  },
  updated(el) {
    panels.get(el)?.fit()
  },
  beforeUnmount(el) {
    panels.get(el)?.stop()
    panels.delete(el)
    leave(el)
  },
}
