import type { ChartDatum, ChartLayer, ContinuousScaleType, YDomain } from '../types/chart.types';
/**
 * 取出圖層資料的原始陣列（不經 Vue Proxy）。
 *
 * ✅ 呼叫端若把 10 萬筆資料放進 ref()，每讀一個欄位都會經過 Proxy 並登記依賴：
 *    逐筆掃描的計算（範圍、最大值、過濾）慢上數倍，記憶體也跟著暴增。
 *    這裡先讀一次 length（陣列長度改變時仍會觸發重算，例如 push），再取原始陣列來掃。
 */
export declare function layerData<T>(layer: {
    data?: T[];
}): T[];
/** 空值不能當成 0：Number(null) 是 0，缺值會把範圍拉到 0 */
export declare const toNumber: (v: unknown) => number;
/**
 * 堆疊長條的一段從哪裡開始：正的往上疊、負的往下疊（與 d3.stackOffsetDiverging 相同）
 */
export declare function stackStart(row: ChartDatum, keys: readonly string[], seriesKey: string): number;
/**
 * 一組圖層的最低與最高的值；沒有任何數值時為 null
 * @param positive 只看正值（對數軸）
 */
export declare function layersYExtent<T extends ChartDatum>(layers: readonly ChartLayer<T>[], positive?: boolean): [number, number] | null;
/** 一組圖層的數值是不是都是整數（件數、次數）；空值略過 */
export declare function layersWhole<T extends ChartDatum>(layers: readonly ChartLayer<T>[]): boolean;
/**
 * 包含 0 的範圍，只在遠離 0 的那一側留 10%。
 *
 * 🔧 原本寫成 [0, max * 1.1]：
 *   - 有負值（差異量、損益）時，負的柱子整根被裁掉
 *   - 全部是負值時 max * 1.1 比 0 還小，軸變成倒過來的 [0, -5.5]
 *   - 全部是 0 時範圍是 [0, 0]，線畫在圖的正中間
 */
export declare function zeroBasedDomain(values: number[]): YDomain | undefined;
/** 沒有指定時的 Y 範圍；沒有資料時為 undefined */
export declare function autoYDomain(layers: readonly ChartLayer[], scaleType?: ContinuousScaleType): YDomain | undefined;
/**
 * 把軸上的數值換成「畫面上等距」的數值，再換回來
 * @description 縮放與平移在這個空間算。對數軸直接拿數值加減的話，游標底下的點會跑掉，往下拖還會變成負的
 */
export declare function axisSpace(scaleType: string | undefined): {
    to: (v: number) => number;
    from: (v: number) => number;
};
