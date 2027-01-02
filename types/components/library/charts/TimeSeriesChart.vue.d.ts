import { type TimeSeriesBand, type TimeSeriesInput, type TimeSeriesLimits, type TimeSeriesMode, type TimeSeriesX } from './utils/timeSeries';
/**
 * TimeSeriesChart —— 時間序列圖（折線 / 面積 / 堆疊）
 *
 * 多條線隨時間變化：各線產量、各站稼動率、溫溼度。x 可以是時間（Date 或 ISO 字串）或數字。
 *
 * - mode：line 折線、area 半透明面積、stack 堆疊（看總量與組成）、percent 百分比堆疊（只看組成）
 * - 滑過任何位置：垂直十字線對齊最近的時間點，tooltip 列出所有線的值（依值排序）與堆疊合計
 * - 拖曳框選一段時間放大（zoomable），「重設縮放」還原；zoom-change 事件
 * - 圖例：點了顯示 / 隱藏（v-model:hidden-series，至少留一條），滑過或聚焦只亮那一條
 * - range-selectable：拖曳改為選一段（v-model:range），列出每條線在這段的平均與其他時間的差別，可再放大；鍵盤 Shift + ← →
 * - smooth：移動平均（v-model:smooth，smooth-options 給切換鈕），原始線變細變淡
 * - limits：標出超出界限的點並計數，‹ › 或 n / p 逐一跳過去
 * - 參考線（目標、上限）與事件標記（換線、保養）
 * - 鍵盤：Tab 進圖後 ← → 逐點、Home / End、↑ ↓ 切換突顯的線、Enter 選取、Esc 取消；目前的值會念出
 * - 附隱藏的資料表給螢幕閱讀器
 */
export interface TimeSeriesReference {
    value: number;
    label?: string;
    color?: string;
}
export interface TimeSeriesMarker {
    x: TimeSeriesX;
    label?: string;
    color?: string;
}
/** 滑過或鍵盤所在的時間點 */
export interface TimeSeriesHover {
    x: number;
    index: number;
    /** 顯示中各線在這個點的原值 */
    values: {
        series: string;
        color: string;
        value: number | null;
    }[];
    /** 顯示中各線正值的合計 */
    total: number;
}
export interface TimeSeriesPointEvent {
    series: string;
    x: number;
    y: number | null;
    index: number;
}
export interface TimeSeriesChartProps {
    series: TimeSeriesInput[];
    mode?: TimeSeriesMode;
    /** 線的形狀：linear 直線、monotone 平滑（不會超過資料）、step 階梯 */
    curve?: 'linear' | 'monotone' | 'step';
    /** 資料點：auto 每條線 40 點以內才畫 */
    showPoints?: 'auto' | 'always' | 'never';
    /** 隱藏的線（v-model:hidden-series） */
    hiddenSeries?: string[];
    /** 拖曳框選放大 */
    zoomable?: boolean;
    /** 拖曳改為選一段（不直接放大） */
    rangeSelectable?: boolean;
    /** 選取的一段（v-model:range） */
    range?: [TimeSeriesX, TimeSeriesX] | null;
    /** 移動平均的點數；0 或 1 不平均（v-model:smooth）。只用在折線與面積 */
    smooth?: number;
    /** 可以切換的移動平均點數，例如 [0, 7, 14]；空陣列時不顯示切換 */
    smoothOptions?: number[];
    /** 上下限：標出超出的點。只用在折線與面積 */
    limits?: TimeSeriesLimits | null;
    referenceLines?: TimeSeriesReference[];
    xMarkers?: TimeSeriesMarker[];
    /** y 範圍；不給時依資料（percent 模式固定 0～100%） */
    yDomain?: [number, number] | null;
    yLabel?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    /** x 的格式；不給時時間用 d3 的多尺度格式、數字用千分位 */
    xFormat?: ((x: number) => string) | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function resetZoom(): void;
declare function setSmooth(n: number): void;
/** 跳到下一個（1）或上一個（−1）超出界限的點 */
declare function jumpOut(dir: 1 | -1): void;
declare function setRange(v: [TimeSeriesX, TimeSeriesX] | null): void;
declare var __VLS_1: {
    tooltipData: TimeSeriesHover | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<TimeSeriesChartProps, {
    /** 取消縮放 */
    resetZoom: typeof resetZoom;
    /** 選一段（null 取消） */
    setRange: typeof setRange;
    /** 選取的一段裡每條線的平均與其他時間的平均 */
    rangeSummary: () => import("./index.js").TimeSeriesSpanStat[];
    /** 設定移動平均的點數（0 關閉） */
    setSmooth: typeof setSmooth;
    /** 超出界限的點 */
    outOfLimits: () => {
        series: string;
        x: number;
        y: number | null;
        index: number;
    }[];
    jumpOut: typeof jumpOut;
    /** 目前的縮放範圍（null = 全部） */
    zoomDomain: () => [number, number] | null;
    /** 隱藏的線 */
    hiddenSeries: () => string[];
    /** 對齊後的 x 與各線的上下緣 */
    bands: () => {
        xs: number[];
        bands: TimeSeriesBand[];
    };
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:range": (range: [number, number] | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-click": (point: TimeSeriesPointEvent) => any;
    "zoom-change": (domain: [number, number] | null) => any;
    "update:hiddenSeries": (names: string[]) => any;
    "hover-change": (hover: TimeSeriesHover | null) => any;
    "update:smooth": (window: number) => any;
}, string, import("vue").PublicProps, Readonly<TimeSeriesChartProps> & Readonly<{
    "onUpdate:range"?: ((range: [number, number] | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-click"?: ((point: TimeSeriesPointEvent) => any) | undefined;
    "onZoom-change"?: ((domain: [number, number] | null) => any) | undefined;
    "onUpdate:hiddenSeries"?: ((names: string[]) => any) | undefined;
    "onHover-change"?: ((hover: TimeSeriesHover | null) => any) | undefined;
    "onUpdate:smooth"?: ((window: number) => any) | undefined;
}>, {
    title: string;
    unit: string;
    width: number;
    height: number;
    mode: TimeSeriesMode;
    range: [TimeSeriesX, TimeSeriesX] | null;
    smooth: number;
    emptyText: string;
    rangeSelectable: boolean;
    limits: TimeSeriesLimits | null;
    autoResize: boolean;
    debounceDelay: number;
    yDomain: [number, number] | null;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    curve: "linear" | "monotone" | "step";
    hiddenSeries: string[];
    yLabel: string;
    showPoints: "auto" | "always" | "never";
    referenceLines: TimeSeriesReference[];
    zoomable: boolean;
    smoothOptions: number[];
    xMarkers: TimeSeriesMarker[];
    xFormat: ((x: number) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
