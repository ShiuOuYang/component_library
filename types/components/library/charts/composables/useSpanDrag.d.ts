import { type ComputedRef } from 'vue';
export interface UseSpanDragOptions {
    /** 是否可拖曳 */
    enabled: () => boolean;
    /** 滑鼠位置對應第幾期（拖出圖外時停在最邊的一期）；不在圖內可回傳 null */
    indexAt: (event: PointerEvent) => number | null;
    /** 放開後的結果：[較前, 較後] */
    onSelect: (span: [number, number]) => void;
    /** 移動超過這個距離才算拖曳（連續座標用，避免手抖）；預設 0，換到別期就算 */
    threshold?: number;
}
/**
 * 沿著類別軸拖曳選一段（起點與終點通常是期別索引，也可以是像素位置）
 *
 * 沒有移到別期就放開算一般點擊，不會變成只有一期的範圍；
 * 拖曳後瀏覽器仍可能送出 click，元件的 click 處理要先呼叫 consumeClick() 略過那一次。
 */
export declare function useSpanDrag(options: UseSpanDragOptions): {
    /** 拖曳中的範圍；沒有在拖或還沒移到別期時為 null */
    dragSpan: ComputedRef<[number, number] | null>;
    onPointerdown: (event: PointerEvent) => void;
    consumeClick: () => boolean;
};
