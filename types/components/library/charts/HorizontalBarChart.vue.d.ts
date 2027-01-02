/**
 * HorizontalBarChart —— 水平長條圖（排行榜）
 *
 * - 不良原因 Top 10、機台產量排名、客戶出貨量…：類別名稱橫向排開，再長也讀得完整
 * - 預設由大到小排序；topN 只取前幾名，showOthers 把其餘併成「其他」
 * - 數值標在長條末端（預留了空間，不會被裁掉）；也可以改用數值軸
 * - highlightKey：強調一列，其餘轉灰（「這一項」才是重點時用）
 * - 負值從基線往左長
 * - 鍵盤：Tab 進入後 ↑ ↓ 逐列、Home / End 第一列 / 最後一列、Enter 等同點擊、Esc 關閉提示或收合「其他」
 * - selectable 可點選列（單選或複選，v-model:selected-keys），選取的列加框、其他轉灰
 * - expandOthers 時點「其他」展開成完整排名（原本併進「其他」的列顏色較淡），下方出現收合按鈕
 */
/** 列的事件 payload */
export interface HorizontalBarEvent {
    /** 原始資料；「其他」為 null */
    datum: Record<string, any> | null;
    key: string;
    label: string;
    value: number;
    /** 第幾名（從 1 開始；「其他」為 null） */
    rank: number | null;
    /** 佔總數的比例（0～1；有負值時為 null） */
    share: number | null;
    isOthers: boolean;
    /** 併進「其他」的原始資料 */
    members: Record<string, any>[];
}
/** 提示框的資料 */
export interface HorizontalBarTooltip extends HorizontalBarEvent {
    valueText: string;
    color: string;
    position: {
        containerX: number;
        containerY: number;
    };
}
/** 參考線（例如目標值） */
export interface HorizontalBarReferenceLine {
    value: number;
    label?: string;
    color?: string;
}
type Row = Record<string, any>;
interface HorizontalBarChartProps {
    width?: number;
    height?: number;
    /** 跟著容器寬度調整（容器需有高度；autoHeight 時只跟寬度） */
    autoResize?: boolean;
    /** 高度依列數撐開（每列 rowHeight），忽略 height */
    autoHeight?: boolean;
    /** ResizeObserver 防抖延遲（毫秒） */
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
    /** 資料鍵的欄位（highlightKey、事件的 key）；沒有時用名稱 */
    keyField?: string;
    keyFn?: ((datum: Row, index: number) => string) | null;
    sort?: 'desc' | 'asc' | 'none';
    /** 只顯示前 N 名 */
    topN?: number | null;
    /** 把前 N 名以外的併成一列 */
    showOthers?: boolean;
    othersLabel?: string;
    /** 數值範圍；未指定時 [min(0, 最小值), max(0, 最大值)] */
    valueDomain?: [number, number] | null;
    /** 數值格式（長條末端、提示框） */
    valueFormat?: ((value: number) => string) | null;
    /** 顯示底部數值軸 */
    showAxis?: boolean;
    /** 數值軸的格線（showAxis 時） */
    showGrid?: boolean;
    /** 左側名稱欄寬；未指定時依最長的名稱（最多圖寬的 40%） */
    labelWidth?: number | null;
    /** 長條粗細（px，最多 24：細長條比粗色塊好讀） */
    barThickness?: number;
    /** autoHeight 時每列高度 */
    rowHeight?: number;
    title?: string;
    /** 長條顏色；未指定時用類別色第 1 號 */
    color?: string | null;
    /** 在長條末端標出數值 */
    showValues?: boolean;
    /** 數值後面加上佔總數的比例 */
    showPercent?: boolean;
    /** 名稱前加上名次 */
    showRank?: boolean;
    /** 參考線（例如目標值） */
    referenceLines?: HorizontalBarReferenceLine[];
    emptyText?: string;
    enableTooltip?: boolean;
    /** 強調這一列，其餘轉灰 */
    highlightKey?: string | number | null;
    /** 點選列：none 不選取、single 單選、multiple 複選 */
    selectable?: 'none' | 'single' | 'multiple';
    /** 選取的項目鍵（可 v-model:selected-keys） */
    selectedKeys?: string[];
    /** 點「其他」時展開成完整排名 */
    expandOthers?: boolean;
    customRenderers?: {
        /** 自訂長條顏色（回傳 null 用預設） */
        barColor?: (datum: Row | null, item: HorizontalBarEvent) => string | null | undefined;
        /** 自訂末端的數值文字 */
        valueLabel?: (datum: Row | null, item: HorizontalBarEvent) => string;
        /** 自訂提示框內容（每行一個字串，數值與名稱之下） */
        tooltip?: (datum: Row | null, item: HorizontalBarEvent) => string[];
    };
}
declare var __VLS_1: {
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
        rank: number | null;
        share: number | null;
        isOthers: boolean;
        members: Record<string, any>[];
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<HorizontalBarChartProps, {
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
    "tooltip-show": (payload: HorizontalBarTooltip) => any;
    "tooltip-hide": () => any;
    "bar-click": (payload: HorizontalBarEvent) => any;
    "bar-hover": (payload: HorizontalBarEvent) => any;
    "others-toggle": (payload: {
        expanded: boolean;
        members: Record<string, any>[];
    }) => any;
}, string, import("vue").PublicProps, Readonly<HorizontalBarChartProps> & Readonly<{
    "onUpdate:selectedKeys"?: ((value: string[]) => any) | undefined;
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onTooltip-show"?: ((payload: HorizontalBarTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onBar-click"?: ((payload: HorizontalBarEvent) => any) | undefined;
    "onBar-hover"?: ((payload: HorizontalBarEvent) => any) | undefined;
    "onOthers-toggle"?: ((payload: {
        expanded: boolean;
        members: Record<string, any>[];
    }) => any) | undefined;
}>, {
    title: string;
    sort: "desc" | "asc" | "none";
    margin: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    color: string | null;
    width: number;
    height: number;
    labelWidth: number | null;
    emptyText: string;
    rowHeight: number;
    selectable: "none" | "single" | "multiple";
    selectedKeys: string[];
    keyField: string;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    showGrid: boolean;
    highlightKey: string | number | null;
    valueDomain: [number, number] | null;
    customRenderers: {
        /** 自訂長條顏色（回傳 null 用預設） */
        barColor?: (datum: Row | null, item: HorizontalBarEvent) => string | null | undefined;
        /** 自訂末端的數值文字 */
        valueLabel?: (datum: Row | null, item: HorizontalBarEvent) => string;
        /** 自訂提示框內容（每行一個字串，數值與名稱之下） */
        tooltip?: (datum: Row | null, item: HorizontalBarEvent) => string[];
    };
    keyFn: ((datum: Row, index: number) => string) | null;
    showValues: boolean;
    autoHeight: boolean;
    topN: number | null;
    showOthers: boolean;
    othersLabel: string;
    showAxis: boolean;
    barThickness: number;
    showPercent: boolean;
    showRank: boolean;
    referenceLines: HorizontalBarReferenceLine[];
    expandOthers: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
