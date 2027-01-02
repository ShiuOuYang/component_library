import { type BoxStats, type QuartileMethod } from './utils/boxPlot';
/**
 * BoxPlotChart —— 箱型圖（可加小提琴圖）
 *
 * - 比較不同機台、班別、批次的分布：中位數、離散程度（IQR）、離群值一張圖看完
 * - mode="violin" 畫出密度形狀，看得出雙峰或偏態（箱型圖看不出來）
 * - quartileMethod="exclusive" 與 Minitab 的四分位數一致
 * - referenceLines 畫規格上下限，和 SPC、Cpk 一起看
 * - selectable：點兩組比較中位數、平均、四分位距；probeable：拖一條門檻線看各組超過的比例
 * - 鍵盤：Tab 進入後 ←→ 逐組、↑↓ 看這一組畫出來的點（離群值）、Home／End、Enter 等同點擊、Esc 依序關閉
 */
/** 組的事件 payload */
export interface BoxPlotGroupEvent {
    key: string;
    label: string;
    /** 沒有數值的組為 null */
    stats: BoxStats | null;
    /** 這一組的原始資料（依數值由小到大） */
    rows: Record<string, any>[];
}
/** 資料點的事件 payload */
export interface BoxPlotPointEvent {
    group: string;
    groupLabel: string;
    value: number;
    outlier: boolean;
    datum: Record<string, any>;
}
/** 提示框的資料 */
export interface BoxPlotTooltip extends BoxPlotGroupEvent {
    /** 指到資料點時才有 */
    point: (BoxPlotPointEvent & {
        name: string;
    }) | null;
    position: {
        containerX: number;
        containerY: number;
    };
}
/** 參考線（規格上下限、目標） */
export interface BoxPlotReferenceLine {
    value: number;
    label?: string;
    color?: string;
}
/** 組的設定：字串就是組的值；物件可另給顯示文字 */
export type BoxPlotGroupInput = string | number | {
    value: string | number;
    label?: string;
};
type Row = Record<string, any>;
interface BoxPlotChartProps {
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    margin?: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    data: Row[];
    groupField?: string;
    valueField?: string;
    /** 資料點提示框顯示的名稱欄位（例如批號、序號） */
    nameField?: string | null;
    /** 組的順序與顯示文字；沒列到的組依出現順序接在後面 */
    groups?: BoxPlotGroupInput[];
    /** 組的排序：原順序、中位數由小到大、由大到小 */
    sort?: 'none' | 'median-asc' | 'median-desc';
    /** 四分位數算法：inclusive（Excel、R）或 exclusive（Minitab） */
    quartileMethod?: QuartileMethod;
    /** 鬚的長度：k 倍 IQR；'minmax' 時鬚畫到最小、最大值 */
    whisker?: number | 'minmax';
    /** box：箱型圖；violin：小提琴圖（中間有窄的箱子） */
    mode?: 'box' | 'violin';
    /** 畫出平均（菱形） */
    showMean?: boolean;
    /** 畫出資料點：只畫離群值、全部、都不畫 */
    showPoints?: 'outliers' | 'all' | 'none';
    /** 組名下方標出筆數 */
    showCount?: boolean;
    /** 參考線（規格上下限、目標） */
    referenceLines?: BoxPlotReferenceLine[];
    /** 數值範圍；未指定時涵蓋所有資料與參考線 */
    valueDomain?: [number, number] | null;
    valueFormat?: ((value: number) => string) | null;
    /** Y 軸名稱（單位） */
    yLabel?: string;
    title?: string;
    /** 箱子顏色；未指定時用類別色第 1 號 */
    color?: string | null;
    /** 強調這一組，其餘轉灰 */
    highlightKey?: string | number | null;
    emptyText?: string;
    enableTooltip?: boolean;
    /** 點組選取（最多兩組；選兩組時第二組與第一組比較） */
    selectable?: boolean;
    /** 選取的組（v-model:selected，組的 key） */
    selected?: string[];
    /** 可在左側數值軸點或拖曳一條門檻線，各組上方標出 ≥ 門檻的比例 */
    probeable?: boolean;
    /** 門檻值（v-model:probe） */
    probe?: number | null;
    customRenderers?: {
        /** 自訂組的提示框內容（每行 [名稱, 值]） */
        tooltip?: (event: BoxPlotGroupEvent) => [string, string][];
    };
}
/** 每組的統計 */
declare function getStats(): BoxPlotGroupEvent[];
declare var __VLS_1: {
    tooltipData: {
        point: {
            group: string;
            groupLabel: string;
            value: number;
            outlier: boolean;
            datum: Record<string, any>;
            name: string;
        } | null;
        position: {
            containerX: number;
            containerY: number;
        };
        key: string;
        label: string;
        stats: {
            n: number;
            min: number;
            max: number;
            q1: number;
            median: number;
            q3: number;
            iqr: number;
            mean: number;
            sd: number;
            lowerFence: number;
            upperFence: number;
            whiskerLow: number;
            whiskerHigh: number;
            outliers: number[];
        } | null;
        rows: Record<string, any>[];
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<BoxPlotChartProps, {
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
    getStats: typeof getStats;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "update:selected": (keys: string[]) => any;
    "chart-resize": (payload: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (payload: BoxPlotPointEvent) => any;
    "tooltip-show": (payload: BoxPlotTooltip) => any;
    "tooltip-hide": () => any;
    "point-click": (payload: BoxPlotPointEvent) => any;
    "update:probe": (value: number | null) => any;
    "group-click": (payload: BoxPlotGroupEvent) => any;
    "group-hover": (payload: BoxPlotGroupEvent) => any;
    "stats-change": (payload: BoxPlotGroupEvent[]) => any;
}, string, import("vue").PublicProps, Readonly<BoxPlotChartProps> & Readonly<{
    "onUpdate:selected"?: ((keys: string[]) => any) | undefined;
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((payload: BoxPlotPointEvent) => any) | undefined;
    "onTooltip-show"?: ((payload: BoxPlotTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onPoint-click"?: ((payload: BoxPlotPointEvent) => any) | undefined;
    "onUpdate:probe"?: ((value: number | null) => any) | undefined;
    "onGroup-click"?: ((payload: BoxPlotGroupEvent) => any) | undefined;
    "onGroup-hover"?: ((payload: BoxPlotGroupEvent) => any) | undefined;
    "onStats-change"?: ((payload: BoxPlotGroupEvent[]) => any) | undefined;
}>, {
    title: string;
    sort: "none" | "median-asc" | "median-desc";
    margin: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    selected: string[];
    color: string | null;
    width: number;
    height: number;
    mode: "box" | "violin";
    showCount: boolean;
    emptyText: string;
    probe: number | null;
    groups: BoxPlotGroupInput[];
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    highlightKey: string | number | null;
    valueDomain: [number, number] | null;
    customRenderers: {
        /** 自訂組的提示框內容（每行 [名稱, 值]） */
        tooltip?: (event: BoxPlotGroupEvent) => [string, string][];
    };
    yLabel: string;
    showPoints: "outliers" | "all" | "none";
    quartileMethod: QuartileMethod;
    referenceLines: BoxPlotReferenceLine[];
    groupField: string;
    nameField: string | null;
    whisker: number | "minmax";
    showMean: boolean;
    probeable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
