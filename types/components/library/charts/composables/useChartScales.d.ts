import { type ComputedRef, type Ref } from 'vue';
import type { ChartDatum, ChartLayer, ChartScalesProps, ProcessedChartLayer, XAccessor, XDomain, XScale, YDomain, YScale } from '../types/chart.types';
/** 依名稱取得建構子，未知名稱退回 linear */
/**
 * 連續 X 軸上有 type:'bar' 圖層時，把 domain 兩端各往外推半個點距。
 * 長條以資料點為中心畫，不推的話第一根與最後一根會有一半畫到座標軸外面。
 * 沒有 bar 圖層、或只有一個點時原樣回傳。Date domain 仍回傳 Date。
 */
export declare function padDomainForBars<X extends number | Date, D>(domain: [X, X], layers: ReadonlyArray<{
    type: string;
    data?: D[];
    xValue?: (d: D) => unknown;
}>): [X, X];
/** 圖表的 X 比例尺；分面圖用同一個函式換算十字線、事件的位置，才不會和圖上的點對不齊 */
export declare function createXScale(type: string | undefined, domain: XDomain, width: number): XScale;
/** 圖表的 Y 比例尺；分面圖用同一個函式推算刻度文字要多寬 */
export declare function createYScale(type: string | undefined, domain: YDomain, height: number): YScale;
export interface UseChartScalesReturn<T = ChartDatum> {
    xScale: ComputedRef<XScale | null>;
    yLeftScale: ComputedRef<YScale | null>;
    yRightScale: ComputedRef<YScale | null>;
    leftLayers: ComputedRef<ChartLayer<T>[]>;
    rightLayers: ComputedRef<ChartLayer<T>[]>;
    processedLeftLayers: ComputedRef<ProcessedChartLayer<T>[]>;
    processedRightLayers: ComputedRef<ProcessedChartLayer<T>[]>;
    /** 沒有縮放時的 X domain（props.xDomain 或依資料推算） */
    baseXDomain: ComputedRef<XDomain | null>;
    /**
     * 滾輪縮放的邊界：資料全覽範圍（連續型）或完整類別清單（band）。
     * 與 baseXDomain 分開：分面圖同步縮放時，props.xDomain 會被設成「縮放後」的範圍，
     * 不能拿它當邊界，否則縮小不回去。
     */
    xZoomBounds: ComputedRef<XDomain | null>;
    /** 沒有縮放時的左右 Y domain，刻度已取整（重設縮放回到這裡） */
    yLeftBaseDomain: ComputedRef<YDomain | null>;
    yRightBaseDomain: ComputedRef<YDomain | null>;
    /**
     * Y 軸滾輪縮放的邊界：顯示中的基準範圍（取整後）與資料實際範圍的聯集。
     * 呼叫端設了 yLeftDomain 而資料超出時，往外縮仍看得到超出的部分。
     */
    yLeftZoomBounds: ComputedRef<YDomain | null>;
    yRightZoomBounds: ComputedRef<YDomain | null>;
    filterDataByXDomain: (data: T[], xValue?: XAccessor<T>) => T[];
}
export declare function useChartScales<T extends ChartDatum = ChartDatum>(props: ChartScalesProps<T>, chartWidth: ComputedRef<number> | Ref<number>, chartHeight: ComputedRef<number> | Ref<number>, currentXDomain: Ref<XDomain | null>, currentYLeftDomain: Ref<YDomain | null>, currentYRightDomain: Ref<YDomain | null>): UseChartScalesReturn<T>;
export default useChartScales;
