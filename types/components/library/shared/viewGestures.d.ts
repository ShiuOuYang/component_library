/**
 * 可以放大、平移的畫面（組織圖、平面圖、影像比對、圖片檢視）的手勢：拖曳、兩指縮放、連點兩下
 *
 * 在手機上這種畫面常常跟螢幕一樣寬。一直攔著手指的話，頁面往下滑到這裡就卡住；完全不攔的話又移不動。
 * 所以還沒放大、沒移動過時，上下滑留給頁面捲動（元素設 touch-action: pan-y），左右滑、兩指縮放才是操作這個畫面；
 * 放大或移動過之後全部歸它（touch-action: none），按「顯示整張」再還給頁面。
 *
 * 座標都從掛事件的那個元素的左上角算。
 */
import { type Ref } from 'vue';
export interface Spot {
    x: number;
    y: number;
}
export interface ViewGestureOptions<T> {
    /** 上下滑要留給頁面嗎（還沒放大、沒移動過） */
    scrolls: () => boolean;
    /** 記下現在的畫面；拖到一半被中斷（瀏覽器改成捲動頁面、來電）時用 restore 還原 */
    save: () => T;
    restore: (view: T) => void;
    /** 用滑鼠或一根手指拖：這次移動了多少、現在在哪裡 */
    drag: (dx: number, dy: number, at: Spot, event: PointerEvent) => void;
    /** 兩指縮放：倍率、中心點、中心點這次移動了多少 */
    pinch: (factor: number, at: Spot, dx: number, dy: number) => void;
    /** 拖曳、縮放結束，手指全部放開（被中斷時不會呼叫） */
    end?: (event: PointerEvent) => void;
    /** 滑鼠連按兩下、手指連點兩下 */
    double?: (at: Spot) => void;
}
export interface ViewGestures {
    down: (event: PointerEvent) => void;
    move: (event: PointerEvent) => void;
    up: (event: PointerEvent) => void;
    cancel: (event: PointerEvent) => void;
    dblclick: (event: MouseEvent) => void;
    /** 按著 */
    pressed: Ref<boolean>;
    /** 正在拖曳或縮放（已經移動了） */
    dragging: Ref<boolean>;
    /** 剛拖曳完的那一次 click 不算點擊：click 處理要先問，true 就略過 */
    consumeClick: () => boolean;
}
export declare function useViewGestures<T>(options: ViewGestureOptions<T>): ViewGestures;
