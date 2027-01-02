/**
 * d3-brush、d3-zoom 的手勢：滑鼠與手指共用的座標、拖出來的範圍，以及手指上下滑時讓頁面捲動
 * @internal
 */
import { type Selection } from 'd3';
/** 觸發 brush 的滑鼠或觸控事件 */
export type BrushSource = MouseEvent | TouchEvent;
type Point = [number, number];
/** 滑鼠或手指在 node 的座標系裡的位置 */
export declare const brushPoint: (source: BrushSource, node: Element | null) => Point;
/**
 * 二維框選拖出來的範圍 [[x0, y0], [x1, y1]]。
 * 剛好拖成水平或垂直的一條線時，D3 當作沒有框到（selection 為 null），改用起點與終點算
 */
export declare const brushBox: (selection: [Point, Point] | null | undefined, from: Point, to: Point) => [Point, Point];
/** 手指的動作：左右滑、上下滑、兩指 */
export type TouchGesture = 'x' | 'y' | 'pinch';
/** brush 的 end 事件是不是因為手指在捲動頁面、或觸控被系統中斷：不是框選，也不是點一下 */
export declare const isPageScroll: (source: Event | null | undefined) => boolean;
/**
 * 讓手指在圖上往上下滑時，頁面照樣捲動。在 layer.call(brush) 或 .call(zoom) 之後呼叫；沒有觸控螢幕時不做事
 *
 * d3 的 brush 與 zoom 會攔住每一個 touchmove（只改 touch-action 沒有用），圖佔滿手機的寬度時，頁面就捲不過去了。
 * 這裡看手指一開始往哪個方向動，問 take 這個動作歸不歸圖管（預設只有直的交給瀏覽器捲動）；
 * 歸圖管的話，之後往哪裡拖都可以。
 *
 * 圖比框寬、要左右捲才看得完時，左右滑是捲框（見 sideScroll.ts）。
 */
export declare function letPageScroll<E extends SVGElement>(selection: Selection<E, unknown, null, undefined>, name?: 'brush' | 'zoom', take?: (gesture: TouchGesture) => boolean): void;
export {};
