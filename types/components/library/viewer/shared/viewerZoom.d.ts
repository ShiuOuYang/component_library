/**
 * 檢視器（Gerber、PCB）的縮放與平移
 *
 * 滑鼠照 d3.zoom：滾輪縮放、按著拖動。手指不給 d3 管 —— 它會攔下所有觸控，頁面往下滑到檢視器就卡住；
 * 改用 useViewGestures：還沒放大時上下滑留給頁面，兩指縮放、點兩下放大。
 *
 * 換圖層顏色、容器變大變小、資料更新都要整張重畫；重畫之後留在原本看的地方。
 */
import { type ComputedRef, type Ref } from 'vue';
import * as d3 from 'd3';
import { type ViewGestures } from '../../shared/viewGestures';
import type { Bounds, FitTransform } from './viewportFit';
type SvgSelection = d3.Selection<SVGSVGElement, unknown, null, undefined>;
type GroupSelection = d3.Selection<SVGGElement, unknown, null, undefined>;
export interface ViewerZoomOptions {
    /** 縮放倍率的範圍 */
    range: () => [number, number];
    change: (zoom: number) => void;
}
export interface ViewerFrame {
    width: number;
    height: number;
    bounds: Bounds;
    fit: FitTransform;
    /** 哪一塊板子：跟上次不同就顯示整張，相同就留在原本看的地方 */
    board: string;
}
export interface ViewerZoom {
    zoom: Ref<number>;
    /** 綁在 svg 的 style 上：還沒放大、沒移動過時，手指上下滑是捲動頁面 */
    touchAction: ComputedRef<'none' | 'pan-y'>;
    /** 綁在 svg 上的手指手勢 */
    touch: Pick<ViewGestures, 'down' | 'move' | 'up' | 'cancel' | 'dblclick'>;
    /** 綁在 svg 的 keydown 上：＋－ 縮放、0 看整張，放大後方向鍵移動（Shift 一次移多一點） */
    key: (event: KeyboardEvent) => void;
    /** 重畫之後呼叫：接到新畫的群組上 */
    attach: (svg: SvgSelection, group: GroupSelection, frame: ViewerFrame) => void;
    detach: () => void;
    zoomIn: () => void;
    zoomOut: () => void;
    reset: () => void;
}
export declare function useViewerZoom({ range, change }: ViewerZoomOptions): ViewerZoom;
export {};
