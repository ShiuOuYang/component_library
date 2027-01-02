import { type ComputedRef, type Ref } from 'vue';
export interface DrawnRangeOptions {
    /** 框裡看得到的範圍（useChartScroll 的 view） */
    view: Readonly<Ref<readonly [number, number]>>;
    /** 整張圖的寬度、框的寬度 */
    width: () => number;
    frame: () => number;
    /** 一開始看最右邊（跟 useChartScroll 的 latest 一樣） */
    latest?: boolean;
    count: () => number;
    /** 第 i 個的位置，由左到右 */
    x: (i: number) => number;
}
/** ChptChartFrame 用：匯出時會把裡面的圖攤開成不用捲的寬度，whole 是 true 的期間整張都要畫 */
export declare const provideDrawWhole: (whole: Readonly<Ref<boolean>>) => void;
/** 由左到右排的，第一個不在 at 左邊的（二分搜尋；沒有就是 count） */
export declare function firstFrom(at: number, count: number, x: (i: number) => number): number;
/**
 * 在框裡左右捲的圖，很寬時只畫看得到的那一段（前後各多一個畫面寬），捲過去才換
 *
 * ✅ 每一點至少 6px 的圖，五千點就是三萬像素寬、幾萬個元素，其實同時只看得到一百多點。
 * 直接匯出這張圖時，圖片是看得到的那一段；從 ChptChartFrame 匯出時整張都畫（見 provideDrawWhole）。
 * @returns 要畫 [from, to) 這幾個
 */
export declare function useDrawnRange({ view, width, frame, latest, count, x }: DrawnRangeOptions): ComputedRef<readonly [number, number]>;
