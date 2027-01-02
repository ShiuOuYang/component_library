/**
 * 垂直堆疊分面的版面計算
 *
 * 純函式：算出每個分面的高度與垂直偏移。抽出來是為了能單獨測試三種
 * 高度分配規則（全部指定 / 部分指定 / 全不指定）與最後一列的額外空間。
 */
/** 分面最小高度（再怎麼擠也要留得下座標軸） */
export declare const MIN_FACET_HEIGHT = 100;
export interface FacetHeightOptions {
    /** 扣掉邊距與間距後，可以分配給所有分面的總高度 */
    availableHeight: number;
    /**
     * 每個分面指定的高度；undefined 表示沒指定。
     * 全部都指定時當作「權重」按比例分配，而不是絕對像素 ——
     * 這樣容器縮放時各分面的比例才維持不變。
     */
    heights: Array<number | undefined>;
    /**
     * 最後一個分面的額外高度。
     * 只有它要畫 X 軸刻度與標籤，需要多留一點空間。
     */
    lastFacetExtraHeight?: number;
    /** 每個分面的最小高度（預設 MIN_FACET_HEIGHT） */
    minHeight?: number;
}
/**
 * 算出每個分面的高度。
 *
 * 三種情況：
 * 1. 全部都有指定 → 當權重按比例分配
 * 2. 部分有指定 → 指定的用固定值，其餘均分剩下的空間
 * 3. 全都沒指定 → 平均分配
 */
export declare function computeFacetHeights(options: FacetHeightOptions): number[];
/**
 * 依高度算出每個分面的垂直偏移（由上往下堆疊）。
 */
export declare function computeFacetOffsets(facetHeights: number[], startY: number, spacing: number): number[];
