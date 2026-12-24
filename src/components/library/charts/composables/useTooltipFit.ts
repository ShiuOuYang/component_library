import { onBeforeUnmount, onMounted, type ObjectDirective } from 'vue'
import { fitTooltip, isFar, isMisplaced, type TipArea, type TipPointer, type TooltipFitInput } from '../utils/tooltipFit'
import { isTouch } from './useTouchHover'

interface OpenTip {
  /** 整個容器都要讓開（一列、一張迷你圖） */
  outside: boolean
  prefer: TooltipFitInput['prefer']
  /** 會切掉提示框的外層：開著的時候不會變，只找一次 */
  clips: HTMLElement[]
  /** 改成 position: fixed 之後還會切掉它的外層；用到時才找 */
  outerClips?: HTMLElement[]
  /** 外層裡放不下，跳出去固定在畫面上了 */
  fixed: boolean
  /** 上一次的 --tip-*：變了就是換了一筆資料 */
  key: string
  /** 這筆資料是游標在圖面上時打開的（不是鍵盤、表格的列、別張圖同步過來的）：離游標太遠就靠過去 */
  follow: boolean
  /** 上一次的標記範圍，與有沒有靠過去 */
  anchor: TipArea | null
  pulled: boolean
}

/** 開著的提示框 */
const open = new Map<HTMLElement, OpenTip>()

/** 最後一次的游標或手指；改用鍵盤後沒有。plot：在圖面上，不是按鈕或表格 */
let pointer: (Omit<TipPointer, 'follow'> & { plot: boolean }) | null = null
let users = 0

const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta']

/** 內容區（不含捲軸）在視窗裡的位置 */
function innerBox(el: HTMLElement): TipArea {
  const r = el.getBoundingClientRect()
  const k = el.offsetWidth ? r.width / el.offsetWidth : 1
  const left = r.left + el.clientLeft * k
  const top = r.top + el.clientTop * k
  return { left, top, right: left + el.clientWidth * k, bottom: top + el.clientHeight * k }
}

const cross = (a: TipArea, b: TipArea): TipArea => ({
  left: Math.max(a.left, b.left),
  top: Math.max(a.top, b.top),
  right: Math.min(a.right, b.right),
  bottom: Math.min(a.bottom, b.bottom),
})

const contains = (a: TipArea, x: number, y: number) => x >= a.left && x <= a.right && y >= a.top && y <= a.bottom

/** 手機放大網頁、叫出鍵盤時，看得到的只有一部分 */
function screenBox(): TipArea {
  const v = window.visualViewport
  if (v) return { left: v.offsetLeft + 4, top: v.offsetTop + 4, right: v.offsetLeft + v.width - 4, bottom: v.offsetTop + v.height - 4 }
  const root = document.documentElement
  return { left: 4, top: 4, right: root.clientWidth - 4, bottom: root.clientHeight - 4 }
}

const clipsContent = ({ overflowX, overflowY }: CSSStyleDeclaration) => overflowX !== 'visible' || overflowY !== 'visible'

function findClips(el: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = []
  for (let p = el.offsetParent as HTMLElement | null; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    if (clipsContent(getComputedStyle(p))) found.push(p)
  }
  return found
}
/** 有這些樣式的外層會把 position: fixed 關在裡面，包著它的框照樣會切掉提示框 */
const holdsFixed = (s: CSSStyleDeclaration) =>
  [s.transform, s.translate, s.scale, s.rotate, s.perspective, s.filter, s.backdropFilter].some((v) => v && v !== 'none') ||
  /transform|perspective|filter/.test(s.willChange) ||
  /paint|layout|strict|content/.test(s.contain) ||
  !!(s.containerType && s.containerType !== 'normal')
function findOuterClips(el: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = []
  let held = false
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const s = getComputedStyle(p)
    held ||= holdsFixed(s)
    if (held && clipsContent(s)) found.push(p)
  }
  return found
}

function place(el: HTMLElement, tip: OpenTip): void {
  // 還沒有版面（藏起來、jsdom）：維持估計的位置
  if (!el.offsetWidth) return
  const { style } = el
  const value = (name: string) => parseFloat(style.getPropertyValue(name)) || 0
  const rawX = style.getPropertyValue('--tip-x').trim()
  if (!rawX) return

  // 靠右緣時瀏覽器會把提示框壓窄，所以先移到左上角量
  Object.assign(style, { position: '', left: '0px', top: '0px', right: 'auto', bottom: 'auto', transform: 'none', width: 'max-content', maxWidth: '', whiteSpace: '' })
  let box = el.getBoundingClientRect()
  const natural = box.width
  const k = natural / el.offsetWidth
  const parent = el.offsetParent as HTMLElement | null
  const chart = parent ? innerBox(parent) : null
  let visible = tip.clips.reduce((area, clip) => cross(area, innerBox(clip)), screenBox())

  // --tip-* 是相對於容器的，換成視窗座標
  const x = box.left + (rawX.endsWith('%') ? ((parent?.clientWidth ?? 0) * value('--tip-x')) / 100 : value('--tip-x')) * k
  const y = box.top + value('--tip-y') * k
  const [halfW, halfH] = [(value('--tip-w') * k) / 2, (value('--tip-h') * k) / 2]
  const anchor: TipArea = { left: x - halfW, right: x + halfW, top: y - halfH, bottom: y + halfH }
  if (tip.outside && chart) Object.assign(anchor, { top: chart.top, bottom: chart.bottom })

  let inside = chart && cross(chart, visible)
  const over = pointer && contains(inside ?? visible, pointer.x, pointer.y) ? pointer : null
  const key = ['--tip-x', '--tip-y', '--tip-w', '--tip-h'].map((name) => style.getPropertyValue(name)).join()
  if (key !== tip.key) Object.assign(tip, { key, follow: !!over?.plot })

  // 標記在捲動框或畫面外（別張圖同步過來的、鍵盤移到還沒捲到的地方）：不要硬拉回畫面裡
  const seen = cross(anchor, visible)
  const away = !!chart && !(over && tip.follow) && (seen.right < seen.left - 8 || seen.bottom < seen.top - 8)
  if (away) inside = visible = chart

  const widthOf = (area: TipArea) => area.right - area.left
  /** 名稱很長：最寬就是 area，換行 */
  const wrap = (area: TipArea) => {
    if (natural > widthOf(area)) Object.assign(style, { maxWidth: `${widthOf(area) / k}px`, whiteSpace: 'normal' })
    box = el.getBoundingClientRect()
  }
  const fit = (areas: TipArea[]) =>
    fitTooltip({ width: box.width, height: box.height, anchor, pointer: over && { ...over, follow: tip.follow }, areas, prefer: tip.prefer })
  const areas = inside && !tip.outside ? [inside, visible] : [visible]

  let at = natural > widthOf(visible) ? null : fit(areas)
  tip.fixed = false
  // 左右捲動的框、小卡片裡放不下：跳出去，固定在畫面上
  if (!at?.fits && !away && tip.clips.length) {
    tip.outerClips ??= findOuterClips(el)
    const outer = tip.outerClips.reduce((area, clip) => cross(area, innerBox(clip)), screenBox())
    wrap(outer)
    const out = fit([outer])
    if (out.fits) {
      at = out
      tip.fixed = true
      style.position = 'fixed'
      box = el.getBoundingClientRect()
    }
  }
  if (!at) {
    wrap(visible)
    at = fit(areas)
  }
  tip.anchor = anchor
  tip.pulled = !!over && tip.follow && isFar(anchor, over)
  style.left = `${(Math.round(at.left) - box.left) / k}px`
  style.top = `${(Math.round(at.top) - box.top) / k}px`
}

function onPointer(event: PointerEvent): void {
  const { clientX: x, clientY: y, target } = event
  const plot = (target instanceof SVGElement || target instanceof HTMLCanvasElement) && !target.closest('button, a')
  pointer = { x, y, touch: isTouch(event), plot }
  // 在同一塊資料裡移動時圖不會重畫，擋到游標或離太遠了才換位置；標記很大時一直跟著游標
  for (const [el, tip] of open) {
    if (!el.parentElement?.contains(target as Node)) continue
    const outOfReach = tip.follow && !!tip.anchor && isFar(tip.anchor, pointer)
    if (outOfReach || tip.pulled || isMisplaced(el.getBoundingClientRect(), { ...pointer, follow: tip.follow })) place(el, tip)
  }
}
function onKeydown(event: KeyboardEvent): void {
  if (!MODIFIERS.includes(event.key)) pointer = null
}
/** 手指開始捲動頁面：之後畫面動了，原本的位置不再是指著的地方 */
function onPointercancel(): void {
  pointer = null
}
function onScroll(event: Event): void {
  const box = event.target as Node
  // 圖自己的框左右捲動後，看得到的範圍變了；固定在畫面上的不會跟著捲
  const sideways = box instanceof HTMLElement && box.scrollWidth > box.clientWidth
  for (const [el, tip] of open) if ((sideways || tip.fixed) && box.contains(el)) place(el, tip)
}

const LISTENERS: [string, (event: never) => void][] = [
  // 進到標記時，瀏覽器先送 mouseenter（提示框打開）才送 pointermove；pointerover 最早，打開時才知道游標在哪
  ['pointerover', onPointer],
  ['pointermove', onPointer],
  ['pointerdown', onPointer],
  ['pointercancel', onPointercancel],
  ['keydown', onKeydown],
  ['scroll', onScroll],
]

/**
 * 提示框照實際大小放：掛在提示框的元素上（v-tip），樣式要有 --tip-x、--tip-y（tooltipPlacement 會給）
 *
 * 畫出來之後、瀏覽器顯示之前，量提示框多大、看得到的範圍在哪（視窗、左右捲動的框、會切掉內容的卡片）、
 * 游標在哪，再決定放哪一邊。所以不必估計大小，也不會跑出畫面、被切掉或蓋住正在看的地方。
 * 圖放在左右捲動的框或小卡片裡、裡面放不下時，改成 position: fixed 跳到框外。
 *
 * v-tip.left：先試左邊（右邊有別的標示）
 * v-tip.outside：一整列、整張迷你圖都要讓開，放在它的上方；--tip-x 可以寫 %
 *
 * @example
 * const vTip = useTooltipFit()
 * <div v-if="tip" v-tip :style="tooltipStyle" role="tooltip">
 */
export function useTooltipFit(): ObjectDirective<HTMLElement, void, 'left' | 'outside'> {
  onMounted(() => {
    if (users++) return
    for (const [type, fn] of LISTENERS) document.addEventListener(type, fn as EventListener, { capture: true, passive: true })
  })
  onBeforeUnmount(() => {
    if (--users) return
    for (const [type, fn] of LISTENERS) document.removeEventListener(type, fn as EventListener, { capture: true })
    pointer = null
  })
  return {
    mounted(el, { modifiers }) {
      const tip: OpenTip = {
        outside: !!modifiers.outside,
        prefer: modifiers.outside ? 'above' : modifiers.left ? 'left' : 'right',
        clips: findClips(el),
        fixed: false,
        key: '',
        follow: false,
        anchor: null,
        pulled: false,
      }
      open.set(el, tip)
      // ✅ 自己一層：跟著滑鼠移動時，底下的圖不用重畫（幾千條線的圖差很多）
      el.style.willChange = 'transform'
      place(el, tip)
    },
    updated(el) {
      place(el, open.get(el)!)
    },
    beforeUnmount(el) {
      open.delete(el)
    },
  }
}
