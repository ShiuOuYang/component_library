/**
 * PieChart —— 圓餅圖／環圈圖（佔比）
 *
 * - innerRadiusRatio 0 是圓餅、預設 0.6 是環圈，中央顯示總數（滑過某一塊時換成那一塊）
 * - 一眼看佔比用：最多 maxSlices 塊（預設 6），其餘最小的幾塊併成「其他」
 * - 顏色跟著項目走（依資料順序），不跟大小排名：隱藏某一塊、數值變動，其他塊不會換色
 * - 圖例一定有名稱、數值與百分比；點圖例隱藏／顯示（可 v-model:hidden-keys）
 * - 只在夠大的扇形上標百分比；值要比較接近時，請改用水平長條圖
 * - 鍵盤：Tab 進入後方向鍵順著圓周切換扇形、Home / End 跳到第一塊 / 最後一塊、Enter 等同點擊、Esc 關閉或返回
 * - selectable 可點選扇形（單選或複選，v-model:selected-keys），選取的扇形突出、其他變淡，中央顯示選取合計
 * - drillOthers 時點「其他」展開它包含的項目，上方出現返回按鈕
 */
/** 扇形事件的 payload */
export interface PieSliceEvent {
    /** 原始資料；「其他」為 null */
    datum: Record<string, any> | null;
    key: string;
    label: string;
    value: number;
    /** 佔目前顯示中總數的比例（0～1） */
    share: number;
    isOthers: boolean;
    members: Record<string, any>[];
}
export interface PieTooltip extends PieSliceEvent {
    valueText: string;
    color: string;
    position: {
        containerX: number;
        containerY: number;
    };
}
type Row = Record<string, any>;
interface PieChartProps {
    width?: number;
    height?: number;
    /** 跟著容器大小調整（容器需有高度） */
    autoResize?: boolean;
    debounceDelay?: number;
    margin?: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    data: Row[];
    labelField?: string;
    valueField?: string;
    /** 資料鍵的欄位（hiddenKeys、colorMap、事件的 key）；沒有時用名稱 */
    keyField?: string;
    keyFn?: ((datum: Row, index: number) => string) | null;
    /** 最多幾塊（含「其他」）；超過時最小的幾塊併成「其他」 */
    maxSlices?: number;
    othersLabel?: string;
    /** 'desc'：從 12 點鐘方向起由大到小；'none'：照資料順序 */
    sort?: 'desc' | 'none';
    /** 類別色（依資料順序取用，不循環）；未指定時用 8 色預設色 */
    colors?: string[] | null;
    /** 指定某些項目的顏色（鍵 → 顏色），優先於 colors */
    colorMap?: Record<string, string> | null;
    /** 內半徑比例：0 為圓餅，0.6 為環圈 */
    innerRadiusRatio?: number;
    /** 扇形之間的縫（px） */
    gap?: number;
    title?: string;
    /** 扇形上的文字：百分比、數值或不顯示（只在夠大的扇形上標） */
    sliceLabel?: 'percent' | 'value' | 'none';
    /** 圖例位置；right 放不下（圓會小於 120px）時自動改放下方 */
    legendPosition?: 'right' | 'bottom' | 'none';
    /** 右側圖例的寬度 */
    legendWidth?: number;
    /** 圖例顯示數值與百分比 */
    showLegendValues?: boolean;
    /** 環圈中央顯示總數 */
    showCenter?: boolean;
    /** 中央總數下方的文字 */
    centerLabel?: string;
    valueFormat?: ((value: number) => string) | null;
    emptyText?: string;
    enableTooltip?: boolean;
    /** 隱藏的項目（可 v-model:hidden-keys） */
    hiddenKeys?: string[];
    /** 強調某一塊（突出並讓其他塊變淡） */
    highlightKey?: string | number | null;
    /** 點選扇形：none 不選取、single 單選、multiple 複選 */
    selectable?: 'none' | 'single' | 'multiple';
    /** 選取的項目鍵（可 v-model:selected-keys） */
    selectedKeys?: string[];
    /** 點「其他」時展開它包含的項目 */
    drillOthers?: boolean;
    customRenderers?: {
        /** 自訂扇形顏色（回傳 null 用預設） */
        sliceColor?: (datum: Row | null, slice: PieSliceEvent) => string | null | undefined;
        /** 自訂提示框內容（每行一個字串，數值與名稱之下） */
        tooltip?: (datum: Row | null, slice: PieSliceEvent) => string[];
    };
}
declare var __VLS_1: {
    total: number;
    active: PieSliceEvent | null;
}, __VLS_3: {
    tooltipData: {
        valueText: string;
        color: string;
        position: {
            containerX: number;
            containerY: number;
        };
        datum: Record<string, any> | null;
        key: string;
        label: string;
        value: number;
        share: number;
        isOthers: boolean;
        members: Record<string, any>[];
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    center?: (props: typeof __VLS_1) => any;
} & {
    tooltip?: (props: typeof __VLS_3) => any;
};
declare const __VLS_base: import("vue").DefineComponent<PieChartProps, {
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "update:selectedKeys": (value: string[]) => any;
    "chart-resize": (payload: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "tooltip-show": (payload: PieTooltip) => any;
    "tooltip-hide": () => any;
    "legend-toggle": (payload: {
        key: string;
        hidden: boolean;
    }) => any;
    "slice-hover": (payload: PieSliceEvent) => any;
    "slice-click": (payload: PieSliceEvent) => any;
    "update:hiddenKeys": (value: string[]) => any;
    "drill-change": (payload: {
        path: string[];
        slice: PieSliceEvent | null;
    }) => any;
}, string, import("vue").PublicProps, Readonly<PieChartProps> & Readonly<{
    "onUpdate:selectedKeys"?: ((value: string[]) => any) | undefined;
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onTooltip-show"?: ((payload: PieTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onLegend-toggle"?: ((payload: {
        key: string;
        hidden: boolean;
    }) => any) | undefined;
    "onSlice-hover"?: ((payload: PieSliceEvent) => any) | undefined;
    "onSlice-click"?: ((payload: PieSliceEvent) => any) | undefined;
    "onUpdate:hiddenKeys"?: ((value: string[]) => any) | undefined;
    "onDrill-change"?: ((payload: {
        path: string[];
        slice: PieSliceEvent | null;
    }) => any) | undefined;
}>, {
    title: string;
    sort: "desc" | "none";
    margin: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    width: number;
    height: number;
    gap: number;
    emptyText: string;
    selectable: "none" | "single" | "multiple";
    selectedKeys: string[];
    keyField: string;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    highlightKey: string | number | null;
    customRenderers: {
        /** 自訂扇形顏色（回傳 null 用預設） */
        sliceColor?: (datum: Row | null, slice: PieSliceEvent) => string | null | undefined;
        /** 自訂提示框內容（每行一個字串，數值與名稱之下） */
        tooltip?: (datum: Row | null, slice: PieSliceEvent) => string[];
    };
    keyFn: ((datum: Row, index: number) => string) | null;
    colors: string[] | null;
    othersLabel: string;
    maxSlices: number;
    colorMap: Record<string, string> | null;
    innerRadiusRatio: number;
    sliceLabel: "percent" | "value" | "none";
    legendPosition: "right" | "bottom" | "none";
    legendWidth: number;
    showLegendValues: boolean;
    showCenter: boolean;
    centerLabel: string;
    hiddenKeys: string[];
    drillOthers: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
