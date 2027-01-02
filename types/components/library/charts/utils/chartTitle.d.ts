/**
 * 圖表標題放哪裡：右上角的按鈕會蓋到時讓到左邊，左邊放不下就排成兩行
 */
import type { ChartMargin } from '../types/chart.types';
export interface PlacedTitle {
    text: string;
    /** 截短時才有值，是完整的標題 */
    full: string | null;
    /** 繪圖區座標 */
    x: number;
    y: number;
    anchor: 'start' | 'middle';
}
/**
 * 圖表標題放哪裡：在繪圖區上方置中；右上角有東西會蓋到時讓到左邊，左邊放不下就排成兩行
 * @param box 右上角的東西多寬（離右緣 8px）；沒有東西時為 0
 * @returns title 標題（沒有標題時為 null）；boxTop 右上角的東西離頂端多遠；wrapped 是否排成兩行
 * @internal
 */
export declare function placeTitle(title: string, width: number, { left, right, top }: ChartMargin, box: number): {
    title: PlacedTitle | null;
    boxTop: number;
    wrapped: boolean;
};
