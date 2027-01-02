/**
 * SparklineChart —— 迷你趨勢線（放在 KPI 數字旁邊）
 *
 * - 線、面積或長條三種；沒有軸，只看走勢
 * - 走勢用淡化色，最新一點用強調色（這一期才是重點）
 * - 可標出最高／最低點、目標參考線
 * - 滑鼠移動時，垂直線對到最近的一點並顯示數值
 * - 資料可以是數字陣列，或物件陣列（valueField / labelField）；null 會斷開線段
 * - 提示框附上與前一點的差異；點一下選取某一點（v-model:selected），再滑過其他點就和它比較
 * - keyboard 開啟時可用 ←→ 逐點、Home / End、Enter 選取、Esc 清除
 */
/** 一個點的事件 payload */
export interface SparklinePoint {
    index: number;
    value: number | null;
    /** labelField 的值（例如日期） */
    label: string;
    datum: unknown;
}
export interface SparklineTooltip extends SparklinePoint {
    valueText: string;
    /** 與前一個有值的點相差多少（沒有前一點時為 null） */
    delta: number | null;
    /** 相對前一點的變化比例（前一點為 0 時為 null） */
    deltaPct: number | null;
    /** 有選取點、且滑過的是另一點時：與選取點的比較 */
    compare: {
        index: number;
        label: string;
        delta: number;
        deltaPct: number | null;
    } | null;
}
interface SparklineChartProps {
    width?: number;
    height?: number;
    /** 跟著容器大小調整（容器需有寬高） */
    autoResize?: boolean;
    debounceDelay?: number;
    /** 預留給端點圓點的空間 */
    margin?: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    /** 數字陣列，或物件陣列（用 valueField / labelField 取值） */
    data: Array<number | null | Record<string, any>>;
    valueField?: string;
    /** 提示框顯示的標籤（例如日期） */
    labelField?: string;
    type?: 'line' | 'area' | 'bar';
    /** 數值範圍；未指定時依資料（長條圖一定含 0） */
    yDomain?: [number, number] | null;
    /** 用在讀螢幕的摘要（畫面上不顯示） */
    title?: string;
    /** 走勢的顏色；未指定時用淡化色 */
    color?: string | null;
    /** 最新一點（或最後一根長條）的顏色；未指定時用類別色第 1 號 */
    accentColor?: string | null;
    showLastPoint?: boolean;
    /** 標出最高與最低點 */
    showMinMax?: boolean;
    /** 參考線（例如目標值） */
    referenceValue?: number | null;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    /** 可用 Tab 聚焦並用方向鍵逐點查看（KPI 卡片裡一排迷你圖時預設關閉，避免一堆停駐點） */
    keyboard?: boolean;
    /** 選取的點（索引；可用 v-model:selected） */
    selected?: number | null;
    /** 點擊（或 Enter）選取點；預設關閉，KPI 卡片裡的迷你圖不會突然變成可點 */
    selectable?: boolean;
    /** 數值越大越好（決定差異的紅綠）；null 時不上色 */
    higherIsBetter?: boolean | null;
}
declare var __VLS_1: {
    tooltipData: {
        valueText: string;
        delta: number | null;
        deltaPct: number | null;
        compare: {
            index: number;
            label: string;
            delta: number;
            deltaPct: number | null;
        } | null;
        index: number;
        value: number | null;
        label: string;
        datum: unknown;
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<SparklineChartProps, {
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
    /** 選取某一點（null 清除） */
    select: (i: number | null) => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "update:selected": (index: number | null) => any;
    "chart-resize": (payload: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (payload: SparklinePoint) => any;
    "tooltip-show": (payload: SparklineTooltip) => any;
    "tooltip-hide": () => any;
    "point-click": (payload: SparklinePoint) => any;
}, string, import("vue").PublicProps, Readonly<SparklineChartProps> & Readonly<{
    "onUpdate:selected"?: ((index: number | null) => any) | undefined;
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((payload: SparklinePoint) => any) | undefined;
    "onTooltip-show"?: ((payload: SparklineTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onPoint-click"?: ((payload: SparklinePoint) => any) | undefined;
}>, {
    title: string;
    margin: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    selected: number | null;
    color: string | null;
    type: "line" | "area" | "bar";
    width: number;
    height: number;
    keyboard: boolean;
    higherIsBetter: boolean | null;
    selectable: boolean;
    accentColor: string | null;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    labelField: string;
    yDomain: [number, number] | null;
    showLastPoint: boolean;
    showMinMax: boolean;
    referenceValue: number | null;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
