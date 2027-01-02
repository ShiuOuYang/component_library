import { type RadialAggregate, type RadialCell } from './utils/radialHeatmap';
/**
 * RadialHeatmapChart —— 環狀熱度圖
 *
 * 一圈是一個類別（星期幾、產線、機台），一格扇區是週期裡的一個位置（24 小時、12 個月），
 * 顏色深淺代表數值。適合找出警報、停機、客訴集中在哪些時段，以及哪一天、哪一條線特別多。
 *
 * - 資料可以是明細（每筆一件事，aggregate="count"）或已彙總的值（valueField + sum / mean / max）
 * - 標題列寫出最高的一格；中心顯示滑過的格子或全部合計
 * - 點一格選取（v-model:selected）；點圈按鈕或外圈的扇區標籤強調整圈 / 整個時段，圖下方顯示合計
 * - 色階圖例點一級只看那一級
 * - aggregate-switchable：標題列切換加總、平均、最大、筆數（v-model:aggregate）
 * - span-selectable：用選單（或 Shift + ← →）選一段時段，可跨過起點（夜班 22 時～5 時），列出合計、佔比與平均分布時的比例（v-model:span）
 * - 鍵盤：Tab 進入後 ← → 換扇區、↑ ↓ 換圈（↑ 往外）、Enter 選取、Esc 依序關提示、清選取、清強調
 */
export interface RadialHeatmapSelection {
    ring: string;
    sector: string;
}
export interface RadialHeatmapTooltip {
    ring: string;
    sector: string;
    value: number | null;
    count: number;
    /** 佔該圈合計的比例 */
    ringShare: number;
    cell: RadialCell;
}
export interface RadialHeatmapChartProps {
    /** 明細或彙總資料，例如 { day: '週一', hour: '14', alarms: 3 } */
    data: Record<string, any>[];
    ringField?: string;
    sectorField?: string;
    /** 數值欄位；不給時計算筆數 */
    valueField?: string;
    /** 同一格多筆時的彙總（v-model:aggregate） */
    aggregate?: RadialAggregate | null;
    /** 標題列顯示彙總方式切換（需要 valueField） */
    aggregateSwitchable?: boolean;
    /** 可選一段連續的扇區看彙總 */
    spanSelectable?: boolean;
    /** 選取的一段 [起, 迄] 扇區，順時針、可跨過起點（v-model:span） */
    span?: [string, string] | null;
    /** 圈的順序（內到外） */
    rings?: string[];
    /** 扇區順序（從 12 點方向順時針） */
    sectors?: string[];
    /** 色階級數 */
    levels?: number;
    /** 各級顏色（淺到深）；不給時用主題色深淺 */
    colors?: string[] | null;
    /** 內圈半徑佔外半徑的比例 */
    innerRadius?: number;
    /** 選取的格子（v-model:selected） */
    selected?: RadialHeatmapSelection | null;
    showLegend?: boolean;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    /** 扇區標籤文字（例如 '14' → '14 時'） */
    sectorFormat?: ((sector: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setAggregate(a: RadialAggregate): void;
declare function setSpan(v: [string, string] | null): void;
declare var __VLS_1: {
    tooltipData: RadialHeatmapTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<RadialHeatmapChartProps, {
    /** 彙總後的圈、扇區與格子 */
    result: () => import("./index.js").RadialHeatmapResult;
    /** 切換彙總方式 */
    setAggregate: typeof setAggregate;
    /** 指定一段扇區 [起, 迄]（順時針，可跨過起點）；null 取消 */
    setSpan: typeof setSpan;
    /** 選取的一段的彙總；沒有選時為 null */
    spanSummary: () => import("./index.js").RadialSpanSummary | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (value: RadialHeatmapSelection | null) => any;
    "cell-click": (cell: RadialCell) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "cell-hover": (cell: RadialCell | null) => any;
    "sector-click": (sector: string) => any;
    "ring-click": (ring: string) => any;
    "update:aggregate": (aggregate: RadialAggregate) => any;
    "update:span": (span: [string, string] | null) => any;
}, string, import("vue").PublicProps, Readonly<RadialHeatmapChartProps> & Readonly<{
    "onUpdate:selected"?: ((value: RadialHeatmapSelection | null) => any) | undefined;
    "onCell-click"?: ((cell: RadialCell) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onCell-hover"?: ((cell: RadialCell | null) => any) | undefined;
    "onSector-click"?: ((sector: string) => any) | undefined;
    "onRing-click"?: ((ring: string) => any) | undefined;
    "onUpdate:aggregate"?: ((aggregate: RadialAggregate) => any) | undefined;
    "onUpdate:span"?: ((span: [string, string] | null) => any) | undefined;
}>, {
    span: [string, string] | null;
    title: string;
    unit: string;
    selected: RadialHeatmapSelection | null;
    width: number;
    height: number;
    emptyText: string;
    levels: number;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    aggregate: RadialAggregate | null;
    rings: string[];
    showLegend: boolean;
    colors: string[] | null;
    innerRadius: number;
    sectors: string[];
    ringField: string;
    sectorField: string;
    aggregateSwitchable: boolean;
    spanSelectable: boolean;
    sectorFormat: ((sector: string) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
