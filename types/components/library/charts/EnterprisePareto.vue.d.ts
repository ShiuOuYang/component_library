import type { ChartDatum, ChartMargin, TooltipPosition } from './types/chart.types';
import type { ParetoDatum, ParetoSortOrder } from './composables/useParetoData';
/**
 * EnterprisePareto —— 柏拉圖
 *
 * 長條、累積線、參考線與座標軸由 D3 畫（資料改變時有過渡動畫）；標題、游標、提示框是樣板。
 * 每一欄的位置與文字都先在 columns 算好，畫圖、提示、鍵盤用同一份。
 */
interface EnterpriseParetoProps {
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    /** 四周留白；沒給的那幾邊依標題、刻度文字的長度決定 */
    margin?: Partial<ChartMargin>;
    /**
     * 柏拉圖資料，每列一個類別；同一個類別有好幾列時加總。
     * 例：[{ category: 'A類缺陷', value: 150 }, …]
     */
    data: ChartDatum[];
    categoryField?: string;
    valueField?: string;
    /** 自動按數值排序；關閉時照傳入順序 */
    autoSort?: boolean;
    sortOrder?: ParetoSortOrder;
    xAxisLabel?: string;
    xAxisFormat?: ((value: string) => string) | null;
    /** 刻度文字的角度；沒給時放得下就放平，放不下轉 -45 度 */
    xAxisAngle?: number;
    yAxisLeftLabel?: string;
    yAxisLeftFormat?: ((value: number) => string) | null;
    /**
     * 左軸範圍 [min, max]；null 依資料推算並留 10% 空間。
     * 'total' 用全部的合計當最大值：左右兩軸對齊，累積線從第一根長條的頂端開始
     */
    valueDomain?: [number, number] | 'total' | null;
    yAxisRightLabel?: string;
    yAxisRightFormat?: (value: number) => string;
    barColor?: string;
    barHoverColor?: string;
    barPadding?: number;
    barBorderRadius?: number;
    /** barBorderRadius 的別名，有值時優先 */
    barCornerRadius?: number | null;
    /** 在長條上方顯示數值 */
    showValuesOnBars?: boolean;
    lineColor?: string;
    lineWidth?: number;
    /** 顯示累積曲線 */
    showCumulativeLine?: boolean;
    showLinePoints?: boolean;
    /** showLinePoints 的別名，有值時優先 */
    showCumulativePoints?: boolean | null;
    pointRadius?: number;
    pointFillColor?: string;
    showReferenceLine?: boolean;
    referenceLinePercent?: number;
    referenceLineColor?: string;
    referenceLineWidth?: number;
    referenceLineDash?: number[];
    /** 把累積超過參考線百分比的尾巴併成一筆「其他」；只剩一項時不併 */
    enableThresholdFilter?: boolean;
    /** 「其他」的名稱；預設依語系。資料裡本來就叫這個名稱的也併進去 */
    otherLabel?: string;
    title?: string;
    /** 數值的寫法；預設千分位、最多兩位小數 */
    valueFormat?: (value: number) => string;
    animationDuration?: number;
    /** 沒有資料時的文字；預設依語系，給空字串就不顯示 */
    emptyText?: string;
    /**
     * 內建提示框。沒給時：用了 tooltip 插槽或監聽 tooltip-show 就不顯示，其他情況顯示。
     * 關閉時也不會發出 tooltip-show
     */
    enableTooltip?: boolean;
    /** v-model:selected：選取的項目（點長條或 Enter／空白鍵切換） */
    selected?: string[] | null;
    /** 長條可選取 */
    selectable?: boolean;
}
declare function clearSelection(): void;
/** 整張圖重畫；沒有改變的部分不會動 */
declare function render(): void;
declare var __VLS_1: {
    tooltipData: ParetoDatum | null;
    tooltipVisible: boolean;
    position: TooltipPosition | null;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<EnterpriseParetoProps, {
    forceRerender: typeof render;
    render: typeof render;
    /** 用程式選取項目 */
    select: (categories: string[]) => void;
    /** 清除選取 */
    clearSelection: typeof clearSelection;
    /** 選取項目的合計與占比 */
    selection: () => import(".").ParetoSelectionSummary | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "update:selected": (categories: string[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": () => any;
    "tooltip-show": (payload: {
        data: ParetoDatum | null;
        position: TooltipPosition;
    }) => any;
    "tooltip-hide": () => any;
    "bar-click": (payload: {
        event: MouseEvent | KeyboardEvent;
        data: ParetoDatum;
    }) => any;
    "bar-hover": (payload: {
        event: MouseEvent;
        data: ParetoDatum;
        clientX: number;
        clientY: number;
    }) => any;
}, string, import("vue").PublicProps, Readonly<EnterpriseParetoProps> & Readonly<{
    "onUpdate:selected"?: ((categories: string[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: (() => any) | undefined;
    "onTooltip-show"?: ((payload: {
        data: ParetoDatum | null;
        position: TooltipPosition;
    }) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onBar-click"?: ((payload: {
        event: MouseEvent | KeyboardEvent;
        data: ParetoDatum;
    }) => any) | undefined;
    "onBar-hover"?: ((payload: {
        event: MouseEvent;
        data: ParetoDatum;
        clientX: number;
        clientY: number;
    }) => any) | undefined;
}>, {
    title: string;
    margin: Partial<ChartMargin>;
    selected: string[] | null;
    width: number;
    height: number;
    emptyText: string;
    animationDuration: number;
    lineWidth: number;
    barColor: string;
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    valueFormat: (value: number) => string;
    enableTooltip: boolean;
    lineColor: string;
    xAxisLabel: string;
    xAxisFormat: ((value: string) => string) | null;
    xAxisAngle: number;
    valueDomain: [number, number] | "total" | null;
    categoryField: string;
    sortOrder: ParetoSortOrder;
    enableThresholdFilter: boolean;
    otherLabel: string;
    autoSort: boolean;
    yAxisLeftLabel: string;
    yAxisLeftFormat: ((value: number) => string) | null;
    yAxisRightLabel: string;
    yAxisRightFormat: (value: number) => string;
    barHoverColor: string;
    barPadding: number;
    barBorderRadius: number;
    barCornerRadius: number | null;
    showValuesOnBars: boolean;
    showCumulativeLine: boolean;
    showLinePoints: boolean;
    showCumulativePoints: boolean | null;
    pointRadius: number;
    pointFillColor: string;
    showReferenceLine: boolean;
    referenceLinePercent: number;
    referenceLineColor: string;
    referenceLineWidth: number;
    referenceLineDash: number[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
