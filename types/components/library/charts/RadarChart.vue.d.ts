import { type RadarAxis, type RadarSeries } from './utils/radar';
/**
 * RadarChart —— 雷達圖
 *
 * 用途：同時比較幾個對象在多個指標上的表現 —— 供應商評分（品質 / 交期 / 成本 / 服務）、各線的 OEE 三率、人員技能。
 * 一個對象一個多邊形，「哪一項特別弱」一眼看出來。
 *
 * - 每一軸有自己的範圍（min / max）；不給時從 0 到最大值取整，`max` 可讓所有軸用同一個刻度
 * - lowerIsBetter：越小越好的指標（不良率、交期天數）反轉方向，越好越靠外圈，軸名稱標 ↓
 * - target：每一軸的目標值畫成虛線多邊形；沒達到目標的值在 tooltip 與資料表標「未達目標」
 * - 滑過點看該系列的值；滑過軸（軸線附近的扇形或軸名稱）看所有系列在這一軸的值、該軸加粗
 * - 鍵盤：Tab 進入圖表後 ← → 逐軸（循環）、Home / End、↑ ↓ 切換突顯的系列、Enter 等同點擊、Esc 關閉；目前的值會念出
 * - 滑過圖例突顯該系列，點圖例顯示 / 隱藏（v-model:hidden-series）
 * - 附隱藏的資料表（指標 × 系列）給螢幕閱讀器；圖例按鈕是 aria-pressed 開關
 * - 指標超過 8 個或系列超過 4 個時建議改用長條圖：多邊形會擠在一起看不出差異
 */
/** 一個系列在某一軸的值（事件與 tooltip 用） */
export interface RadarValue {
    series: string;
    color: string;
    value: number | null;
    /** 沒達到目標（沒有 target 時一律 false） */
    belowTarget: boolean;
}
/** axis-click / axis-hover / tooltip slot 的內容 */
export interface RadarAxisEvent {
    axis: RadarAxis;
    index: number;
    /** 只含顯示中的系列 */
    values: RadarValue[];
    target: number | null;
}
/** point-click 的內容 */
export interface RadarPointEvent extends RadarValue {
    axis: RadarAxis;
}
interface RadarChartProps {
    axes: RadarAxis[];
    series: RadarSeries[];
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 網格圈數 */
    levels?: number;
    /** 所有軸共用的最大值（軸自己的 max 優先） */
    max?: number | null;
    /** 填色透明度 */
    fillOpacity?: number;
    showLegend?: boolean;
    valueFormat?: ((value: number, axis: RadarAxis) => string) | null;
    /** 每一軸的目標值（依軸的 key）；畫成虛線多邊形 */
    target?: Record<string, number | null | undefined> | null;
    /** 目標的名稱（圖例、資料表） */
    targetLabel?: string;
    /** 隱藏的系列名稱（v-model:hidden-series） */
    hiddenSeries?: string[];
    /** 滑過或鍵盤選到時顯示 tooltip（關掉時仍可用 tooltip slot） */
    enableTooltip?: boolean;
    emptyText?: string;
}
declare var __VLS_1: {
    tooltipData: RadarAxisEvent | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<RadarChartProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-click": (payload: RadarPointEvent) => any;
    "visibility-change": (visible: string[]) => any;
    "update:hiddenSeries": (hidden: string[]) => any;
    "axis-click": (payload: RadarAxisEvent) => any;
    "axis-hover": (payload: RadarAxisEvent | null) => any;
}, string, import("vue").PublicProps, Readonly<RadarChartProps> & Readonly<{
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-click"?: ((payload: RadarPointEvent) => any) | undefined;
    "onVisibility-change"?: ((visible: string[]) => any) | undefined;
    "onUpdate:hiddenSeries"?: ((hidden: string[]) => any) | undefined;
    "onAxis-click"?: ((payload: RadarAxisEvent) => any) | undefined;
    "onAxis-hover"?: ((payload: RadarAxisEvent | null) => any) | undefined;
}>, {
    target: Record<string, number | null | undefined> | null;
    title: string;
    max: number | null;
    width: number;
    height: number;
    emptyText: string;
    levels: number;
    fillOpacity: number;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number, axis: RadarAxis) => string) | null;
    enableTooltip: boolean;
    hiddenSeries: string[];
    showLegend: boolean;
    targetLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
