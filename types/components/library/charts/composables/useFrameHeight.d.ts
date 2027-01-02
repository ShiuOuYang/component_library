import { type ComputedRef, type Ref } from 'vue';
/**
 * ChptChartFrame 用：量圖表區的內高，提供給裡面的圖表；內容還是放不下時要能捲動
 * @param definite 高度是外框決定的（給了 height，或正在放大）；否則高度跟著內容，只看寬度夠不夠
 * @returns 內容超出圖表區（要開捲動）
 */
export declare function provideFrameHeight(body: Readonly<Ref<HTMLElement | null>>, expanded: Readonly<Ref<boolean>>, definite: () => boolean): Readonly<Ref<boolean>>;
export interface FrameHeightOptions<K extends string = 'height'> {
    /** 使用端用哪個 prop 指定高度，預設 height；正方形的圖用 size。給好幾個時，指定了任何一個都算 */
    prop?: K | readonly K[];
    /** 沒有配合外框時的高度，預設是那個 prop 的值（高度由內容決定的圖給算出來的高度） */
    natural?: () => number;
    /** 再矮就看不清楚的高度。給 natural 一樣的值就是只會長高、不會縮短 */
    min?: () => number;
    /** 再高就不好看的高度，預設不限；超過時留白 */
    max?: () => number;
    /** 實際畫出來的高度，預設就是回傳的高度；等比例縮放的圖不一定用得完 */
    drawn?: () => number;
    /** 只在某些模式下由列數決定高度時用：回傳 false 就不配合 */
    enabled?: () => boolean;
}
/**
 * 高度由 prop 或內容決定的圖表用：在 ChptChartFrame 裡配合外框的高度
 *
 * - 放大檢視：撐滿整個圖表區
 * - 平常：外框有給 height、圖表自己沒有指定高度時配合外框；自己指定了就照指定的
 * - 外框裡有兩張圖上下排：分不出誰該多高，維持原本的高度（並排的各自配合）
 * - 不在外框裡，或沒有開 autoResize：就是原本的高度
 *
 * @description 圖例、摘要那幾列的高度會隨寬度換行改變，所以用量的：
 *   其他列 = 整個元件的高度 − 目前畫的高度 + 外框裡圖表上下的其他東西；圖的高度 = 可用高度 − 其他列
 */
export declare function useFrameHeight<K extends string = 'height'>(props: Readonly<{
    autoResize?: boolean;
} & {
    [P in NoInfer<K>]?: number;
}>, options?: FrameHeightOptions<K>): ComputedRef<number>;
export interface FrameRowsOptions<K extends string = 'rowHeight'> {
    /** 使用端用哪個 prop 指定每列的高度，預設 rowHeight（沒有這個 prop 的圖一律配合） */
    prop?: K;
    /** 原本每列的高度 */
    rowHeight: () => number;
    /** 每列最矮縮到多少，預設七成；列高由文字決定的圖給 rowHeight 一樣的值（長條變細也省不了空間） */
    minRow?: () => number;
    rows: () => number;
    /** 同一張 svg 裡、列以外的高度（座標軸、上下留白）；一列一個 HTML 元素時不用給 */
    extra?: () => number;
    enabled?: () => boolean;
}
/**
 * 高度由列數決定的圖表用：在 ChptChartFrame 裡把每列加高或縮一點，配合外框的高度
 *
 * - 外框有剩：每列最多加高到兩倍。再高長條就太粗，寧可留白
 * - 差一點放不下：每列最多縮到七成，還放不下才在外框裡捲動
 * - 使用端自己指定了每列高度就照指定的，放大檢視時才加高
 *
 * @returns 每列的高度；加高、縮短時取整數，格線才清楚
 */
export declare function useFrameRows<K extends string = 'rowHeight'>(props: Readonly<{
    autoResize?: boolean;
} & {
    [P in NoInfer<K>]?: number;
}>, options: FrameRowsOptions<K>): ComputedRef<number>;
