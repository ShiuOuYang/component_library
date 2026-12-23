/**
 * d3-brush、d3-zoom 的手勢：滑鼠與手指共用的座標、拖出來的範圍，以及手指上下滑時讓頁面捲動
 * @internal
 */
import { pointer, type Selection } from 'd3'
import { inSideScroll } from './sideScroll'

/** 觸發 brush 的滑鼠或觸控事件 */
export type BrushSource = MouseEvent | TouchEvent
type Point = [number, number]

/** 滑鼠或手指在 node 的座標系裡的位置 */
export const brushPoint = (source: BrushSource, node: Element | null): Point => pointer('changedTouches' in source ? source.changedTouches[0] : source, node)

/**
 * 二維框選拖出來的範圍 [[x0, y0], [x1, y1]]。
 * 剛好拖成水平或垂直的一條線時，D3 當作沒有框到（selection 為 null），改用起點與終點算
 */
export const brushBox = (selection: [Point, Point] | null | undefined, from: Point, to: Point): [Point, Point] =>
  selection ?? [
    [Math.min(from[0], to[0]), Math.min(from[1], to[1])],
    [Math.max(from[0], to[0]), Math.max(from[1], to[1])],
  ]

// === 手指上下滑 ===

type TouchHandler = (this: SVGElement, event: TouchEvent, datum: unknown) => void

/** 手指的動作：左右滑、上下滑、兩指 */
export type TouchGesture = 'x' | 'y' | 'pinch'

interface Gesture {
  x: number
  y: number
  /** 交給圖（框選、縮放）或頁面（捲動）；還沒決定時為 null */
  kind: 'chart' | 'page' | null
}

/** 手指動多遠（px）才決定方向；太短只是抖動 */
const SLOP = 4

/** 進行中的觸控。記在元素上：拖到一半圖重畫了（重新呼叫 letPageScroll）也接得下去 */
const gestures = new WeakMap<Element, Gesture>()
/** 捲動頁面的那次觸控，結束時的事件 */
const scrolls = new WeakSet<Event>()

/** brush 的 end 事件是不是因為手指在捲動頁面、或觸控被系統中斷：不是框選，也不是點一下 */
export const isPageScroll = (source: Event | null | undefined): boolean => !!source && (source.type === 'touchcancel' || scrolls.has(source))

/**
 * 讓手指在圖上往上下滑時，頁面照樣捲動。在 layer.call(brush) 或 .call(zoom) 之後呼叫；沒有觸控螢幕時不做事
 *
 * d3 的 brush 與 zoom 會攔住每一個 touchmove（只改 touch-action 沒有用），圖佔滿手機的寬度時，頁面就捲不過去了。
 * 這裡看手指一開始往哪個方向動，問 take 這個動作歸不歸圖管（預設只有直的交給瀏覽器捲動）；
 * 歸圖管的話，之後往哪裡拖都可以。
 *
 * 圖比框寬、要左右捲才看得完時，左右滑是捲框（見 sideScroll.ts）。
 */
export function letPageScroll<E extends SVGElement>(
  selection: Selection<E, unknown, null, undefined>,
  name: 'brush' | 'zoom' = 'brush',
  take: (gesture: TouchGesture) => boolean = (gesture) => gesture !== 'y'
): void {
  const layer = selection as unknown as Selection<SVGElement, unknown, null, undefined>
  const [started, moved, ended] = ['start', 'move', 'end'].map((type) => layer.on(`touch${type}.${name}`) as unknown as TouchHandler | undefined)
  if (!started || !moved || !ended) return
  layer
    // SVG 裡的元素要是 block，touch-action 才有效
    .style('display', 'block')
    // --chart-pan 在左右捲得動的框裡是 pan-x pan-y（styles/charts.css）
    .style('touch-action', 'var(--chart-pan, pan-y)')
    .on(`touchstart.${name}`, function (event: TouchEvent, datum) {
      const pinch = event.touches.length > 1
      // 正在捲動時又放上第二根手指：還是捲動
      if (!pinch || gestures.get(this)?.kind !== 'page') {
        const { clientX, clientY } = event.touches[0]
        gestures.set(this, { x: clientX, y: clientY, kind: pinch ? (take('pinch') ? 'chart' : 'page') : null })
      }
      started.call(this, event, datum)
    })
    .on(`touchmove.${name}`, function (event: TouchEvent, datum) {
      const gesture = gestures.get(this)
      if (gesture && !gesture.kind) {
        const { clientX, clientY } = event.changedTouches[0]
        const [dx, dy] = [Math.abs(clientX - gesture.x), Math.abs(clientY - gesture.y)]
        if (Math.max(dx, dy) < SLOP) return
        const along = dy > dx ? 'y' : 'x'
        gesture.kind = take(along) && !(along === 'x' && inSideScroll(this)) ? 'chart' : 'page'
      }
      if (gesture?.kind !== 'page') moved.call(this, event, datum)
    })
    .on(`touchend.${name} touchcancel.${name}`, function (event: TouchEvent, datum) {
      if (gestures.get(this)?.kind === 'page') scrolls.add(event)
      if (!event.touches.length) gestures.delete(this)
      // 照樣交給 D3：它要收拾按下時的狀態
      ended.call(this, event, datum)
    })
}
