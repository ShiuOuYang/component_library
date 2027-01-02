/**
 * 圖表外框的尺寸：四周留白、圖例排列、X 刻度文字的空間
 *
 * 沒有給 margin（或只給了其中幾邊）時，上下的留白依實際要畫的東西決定：
 * 沒標題時上方不必空一大塊，X 標籤轉了角度、圖例排成兩列時下方自動加高。
 * 左右固定 80px，上下排的多張圖 X 軸才對得齊；圖很窄時才依刻度文字的寬度縮小。
 * @internal
 */
import { type ComputedRef } from 'vue';
import type { ChptLocale } from '../../../shared/locale';
import type { ChartMargin, XDomain, YDomain } from '../../types/chart.types';
import type { DualAxisResolvedProps } from './context';
import { type LegendRow } from './frameLayout';
/** X 軸標題佔的高度 */
export declare const AXIS_TITLE = 18;
export interface FrameLayoutInput {
    props: DualAxisResolvedProps;
    i18n: ComputedRef<ChptLocale>;
    effectiveWidth: ComputedRef<number>;
    effectiveHeight: ComputedRef<number>;
    /** 沒有縮放時的 X 範圍；用函式取，比例尺建立在這個版面之後 */
    baseXDomain: () => XDomain | null;
    /** 一側 Y 軸全部資料的範圍（不隨縮放改變，留白才不會跟著跳） */
    yBounds: (side: 'left' | 'right') => YDomain | null;
    /** 第 index 個圖層畫出來的顏色 */
    paintAt: (index: number) => string;
}
export declare function useFrameLayout({ props, i18n, effectiveWidth, effectiveHeight, baseXDomain, yBounds, paintAt }: FrameLayoutInput): {
    chartWidth: ComputedRef<number>;
    chartHeight: ComputedRef<number>;
    plotMargin: ComputedRef<ChartMargin>;
    legendRows: ComputedRef<LegendRow[]>;
    legendRowHeight: ComputedRef<24 | 20>;
    legendTop: ComputedRef<number>;
    tickRoom: ComputedRef<import("../../utils/axisLabels").LabelRoom>;
    xTitleY: ComputedRef<number>;
};
export type FrameLayout = ReturnType<typeof useFrameLayout>;
