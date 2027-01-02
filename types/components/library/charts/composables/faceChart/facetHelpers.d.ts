import type { ChartLayer, TooltipPayload } from '../../types/chart.types';
import { type ChptLocale } from '../../../shared/locale';
/**
 * 分面圖（FacetedChart / GridFacetChart）共用的小工具：
 * 共用圖例、預設 tooltip 的內容、X 值的讀數格式。
 *
 * 最後一個參數 locale 是元件目前的語系（useLocale().value），不傳時為繁中。
 */
/** 圖層在圖例 / tooltip 上的名稱 */
export declare function layerLabel(layer: ChartLayer, locale?: ChptLocale): string;
/** 堆疊長條一段的顏色：colorScale 可以是函式（含 d3 的 ordinal scale）或「段名 → 色碼」的表；都沒有時依順序取色 */
export declare function resolveSeriesColor(colorScale: ChartLayer['colorScale'], seriesKey: string, seriesIndex: number): string;
/**
 * 圖層實際畫出來的顏色。
 * 圖例、提示框與游標都要用這個：各自寫預設值的話，沒指定顏色的長條圖上是一色、圖例是另一色。
 * @param barIndex 在所有長條圖層裡的順序（沒指定顏色的長條依序取色）
 */
export declare function layerPaint(layer: ChartLayer, locale?: ChptLocale, barIndex?: number): string;
/**
 * 一張圖裡每個圖層的顏色；沒指定顏色的長條依並排的順序取（先左軸再右軸）。
 * 要傳全部的圖層（含隱藏的），切換顯示時其他長條的顏色才不會換掉。
 */
export declare function layerPaints(layers: readonly ChartLayer[], locale?: ChptLocale): string[];
export interface LegendEntry {
    label: string;
    color: string;
    type: ChartLayer['type'];
}
/**
 * 所有分面的圖層合成一份圖例（同名只列一次）。
 * 堆疊長條以 stackKeys 各段為單位（顏色取 colorScale）。
 */
export declare function collectLegend(layerGroups: (ChartLayer[] | undefined)[], locale?: ChptLocale): LegendEntry[];
/**
 * 依共用圖例的顯示狀態處理某個分面的圖層：
 *   - 被隱藏的圖層拿掉；堆疊長條只拿掉被隱藏的那一段
 *   - 各分面自己的圖例關掉（已經有共用圖例，不必每一格都畫一份）
 */
export declare function applySharedLegend(layers: ChartLayer[] | undefined, hidden: Set<string>, sharedLegend: boolean, locale?: ChptLocale): ChartLayer[];
/** 每格摘要的算法 */
export type FacetStat = 'sum' | 'mean' | 'max' | 'min' | 'last';
/**
 * 一格的摘要數字
 * @description 用第一個有數值的圖層（或 series 指定的圖層名稱、堆疊的段名）；堆疊長條先把每一筆的各段相加
 * @returns 沒有數值時為 null
 */
export declare function facetStat(layers: ChartLayer[] | undefined, stat: FacetStat, series?: string, locale?: ChptLocale): {
    value: number;
    layer: ChartLayer;
} | null;
/** 依摘要排列分面變數的值：同一個值有好幾格時取平均；沒有摘要的排最後，一樣時維持原順序 */
export declare function rankFacetValues(values: readonly unknown[], cells: readonly {
    key: unknown;
    stat: number | null;
}[], dir: 'asc' | 'desc'): unknown[];
/** X 值的讀數：有 formatter 用 formatter，日期用本地格式，其餘轉字串 */
export declare function formatXValue(value: unknown, format?: ((value: never) => string) | null, locale?: ChptLocale): string;
/** 提示框裡的數值（沒有給格式時）：四位有效數字，至少到小數兩位。span 是軸的範圍，很窄時多留幾位小數 */
export declare const formatReading: (value: number, span?: number) => string;
export interface TooltipRow {
    label: string;
    value: string;
    color: string;
}
/**
 * 預設 tooltip 的內容：X 值 + 這一筆在該圖層的值（依左右軸的格式化函式）。
 *
 * 原本只取 layers[0] 的 yValue —— 滑到第二個圖層（例如右軸的良率折線）時，
 * 顯示的卻是第一個圖層的數字；沒有 yValue 的圖層（堆疊長條）則直接印出整筆 JSON。
 */
export declare function tooltipRows(payload: TooltipPayload, formats: {
    yLeft?: (v: number) => string;
    yRight?: (v: number) => string;
}, locale?: ChptLocale): {
    x: string | null;
    rows: TooltipRow[];
    xRaw: unknown;
};
