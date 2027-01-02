export interface UsePointerDragOptions<T> {
    /** 按下時：回傳這次拖曳要帶著的資料；回傳 null 表示這裡不能拖 */
    start: (event: PointerEvent) => T | null;
    /** 按著移動；離起點超過 threshold 之後才開始收到 */
    move?: (event: PointerEvent, state: T) => void;
    /** 拖曳後放開；回傳 false 表示不算拖曳（例如還在同一格），接著的 click 照常處理 */
    end: (event: PointerEvent, state: T) => void | false;
    /** 沒拖動就放開（一般點擊有 click 可用時不需要） */
    press?: (event: PointerEvent, state: T) => void;
    /** 沒放開就結束：手指往上滑變成捲動頁面、按 Esc、元件卸載、沒收到放開的事件。把畫面還原，不要送出結果 */
    cancel?: (state: T) => void;
    /** 移動超過這個距離（px）才算拖曳，免得手抖；預設 3 */
    threshold?: number;
}
/**
 * 按住拖曳：滑鼠、手指、觸控筆同一套
 *
 * 只認一開始按下的那根手指。手指往上滑時瀏覽器會改成捲動頁面，送的是 pointercancel 而不是 pointerup ——
 * 沒處理的話拖曳狀態會留著，下一次點別的地方就突然冒出一段範圍。
 * 能拖的元素要設 touch-action（左右拖的圖面用 pan-y，拖曳線用 none），不然手指一動就被當成捲動。
 * 拖曳後瀏覽器仍可能送出 click，元件的 click 處理要先呼叫 consumeClick() 略過那一次。
 * 拖曳中圖的大小不變（見 dragHold）：旁邊的文字多一行時，比例尺才不會在手指底下換掉。
 */
export declare function usePointerDrag<T>(options: UsePointerDragOptions<T>): {
    onPointerdown: (event: PointerEvent) => void;
    consumeClick: () => boolean;
    /** 現在就中斷 */
    stop: () => void;
};
