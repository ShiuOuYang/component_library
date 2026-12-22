/**
 * d3-brush 的框選手勢：滑鼠與手指共用的座標、拖出來的範圍，以及手指上下滑時讓頁面捲動
 * @internal
 */
import { pointer, type Selection } from 'd3'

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

type TouchHandler = (this: SVGGElement, event: TouchEvent, datum: unknown) => void

interface Gesture {
  x: number
  y: number
  /** 還沒決定時為 null */
  kind: 'brush' | 'scroll' | null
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
 * 讓手指在框選層上往上下滑時，頁面照樣捲動。在 layer.call(brush) 之後呼叫；沒有觸控螢幕時不做事
 *
 * d3-brush 會攔住每一個 touchmove（只改 touch-action 沒有用），圖佔滿手機的寬度時，頁面就捲不過去了。
 * 這裡看手指一開始往哪個方向動：直的交給瀏覽器捲動，橫的才是框選；開始框選之後往哪裡拖都可以。
 */
export function letPageScroll(layer: Selection<SVGGElement, unknown, null, undefined>): void {
  const moved = layer.on('touchmove.brush') as TouchHandler | undefined
  const ended = layer.on('touchend.brush') as TouchHandler | undefined
  if (!moved || !ended) return
  layer
    .style('touch-action', 'pan-y')
    .on('touchstart.scroll', function (event: TouchEvent) {
      // 正在捲動時又放上第二根手指：還是捲動
      if (event.touches.length > 1 && gestures.get(this)?.kind === 'scroll') return
      const { clientX, clientY } = event.touches[0]
      gestures.set(this, { x: clientX, y: clientY, kind: event.touches.length > 1 ? 'brush' : null })
    })
    .on('touchmove.brush', function (event: TouchEvent, datum) {
      const gesture = gestures.get(this)
      if (gesture && !gesture.kind) {
        const { clientX, clientY } = event.changedTouches[0]
        const [dx, dy] = [Math.abs(clientX - gesture.x), Math.abs(clientY - gesture.y)]
        if (Math.max(dx, dy) < SLOP) return
        gesture.kind = dy > dx ? 'scroll' : 'brush'
      }
      if (gesture?.kind !== 'scroll') moved.call(this, event, datum)
    })
    .on('touchend.brush touchcancel.brush', function (event: TouchEvent, datum) {
      if (gestures.get(this)?.kind === 'scroll') scrolls.add(event)
      if (!event.touches.length) gestures.delete(this)
      // 照樣交給 D3：它要收拾按下時的狀態
      ended.call(this, event, datum)
    })
}
