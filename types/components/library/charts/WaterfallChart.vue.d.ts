import { type WaterfallKind } from './utils/waterfall';
/**
 * WaterfallChart —— 瀑布圖
 *
 * - 良率損失拆解：投入數 → 各站報廢 → 良品數；月營收、成本的增減分析
 * - 每根長條從前一根結束的地方開始，「每一步加減多少」一眼看出來
 * - 種類：start（起點）、delta（增減）、subtotal（小計）、total（總計）；totalLabel 自動補最後的總計
 * - 增減用 ▲▼ 與正負號標示，不只靠顏色；increaseIsGood 決定增加是好（綠）還是壞（紅）
 */
/** 長條的事件 payload */
export interface WaterfallEvent {
    key: string;
    label: string;
    kind: WaterfallKind;
    /** start：絕對值；delta：增減；subtotal/total：累計值 */
    value: number;
    from: number;
    to: number;
    /** 佔起點的比例（例如這一站報廢了投入數的幾 %；總計就是良率）；沒有起點時為 null */
    shareOfStart: number | null;
    /** 原始資料；自動加上的總計為 null */
    datum: Record<string, any> | null;
}
/** 提示框的資料 */
export interface WaterfallTooltip extends WaterfallEvent {
    valueText: string;
    color: string;
    position: {
        containerX: number;
        containerY: number;
    };
}
type Row = Record<string, any>;
interface WaterfallChartProps {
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
    labelField?: string;
    valueField?: string;
    /** 種類欄位（'start' | 'delta' | 'subtotal' | 'total'）；沒有時第一項是起點，其餘是增減 */
    kindField?: string | null;
    keyField?: string | null;
    /** 沒有種類欄位時，第一項當起點 */
    firstIsStart?: boolean;
    /** 最後自動加一根總計（例如「良品」）；null 時不加 */
    totalLabel?: string | null;
    /** 增加是好事（營收）還是壞事（成本）：決定增加用綠色還是紅色 */
    increaseIsGood?: boolean;
    /** 起點、小計、總計的顏色；未指定時用類別色第 1 號 */
    totalColor?: string | null;
    /**
     * Y 軸從 0 開始（預設）。起點很大、增減很小時（投入一萬片、每站報廢幾十片）可以關掉：
     * 軸改從資料附近開始，起點與合計的長條底部畫截斷記號，提醒長度不是從 0 量起
     */
    zeroBaseline?: boolean;
    /** 長條最寬（px） */
    barMaxWidth?: number;
    showConnectors?: boolean;
    showValues?: boolean;
    /** 增減的數值後面加上佔起點的比例 */
    showPercent?: boolean;
    showLegend?: boolean;
    valueFormat?: ((value: number) => string) | null;
    title?: string;
    emptyText?: string;
    enableTooltip?: boolean;
    /** 點長條選取（Shift＋點擊擴大成一段），顯示這一段的增減合計 */
    selectable?: boolean;
    /** 選取的區間 [第一項, 最後一項]（位置，含；可 v-model:selected-range） */
    selectedRange?: [number, number] | null;
    customRenderers?: {
        /** 自訂長條顏色（回傳 null 用預設） */
        barColor?: (event: WaterfallEvent) => string | null | undefined;
        /** 自訂提示框內容（每行一個字串，數值與名稱之下） */
        tooltip?: (event: WaterfallEvent) => string[];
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
        key: string;
        label: string;
        kind: WaterfallKind;
        value: number;
        from: number;
        to: number;
        shareOfStart: number | null;
        datum: Record<string, any> | null;
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<WaterfallChartProps, {
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "chart-resize": (payload: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "tooltip-show": (payload: WaterfallTooltip) => any;
    "tooltip-hide": () => any;
    "bar-click": (payload: WaterfallEvent) => any;
    "bar-hover": (payload: WaterfallEvent) => any;
    "update:selectedRange": (range: [number, number] | null) => any;
}, string, import("vue").PublicProps, Readonly<WaterfallChartProps> & Readonly<{
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onTooltip-show"?: ((payload: WaterfallTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onBar-click"?: ((payload: WaterfallEvent) => any) | undefined;
    "onBar-hover"?: ((payload: WaterfallEvent) => any) | undefined;
    "onUpdate:selectedRange"?: ((range: [number, number] | null) => any) | undefined;
}>, {
    title: string;
    margin: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    width: number;
    height: number;
    emptyText: string;
    selectable: boolean;
    keyField: string | null;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    customRenderers: {
        /** 自訂長條顏色（回傳 null 用預設） */
        barColor?: (event: WaterfallEvent) => string | null | undefined;
        /** 自訂提示框內容（每行一個字串，數值與名稱之下） */
        tooltip?: (event: WaterfallEvent) => string[];
    };
    showLegend: boolean;
    showValues: boolean;
    showPercent: boolean;
    kindField: string | null;
    firstIsStart: boolean;
    totalLabel: string | null;
    increaseIsGood: boolean;
    totalColor: string | null;
    zeroBaseline: boolean;
    barMaxWidth: number;
    showConnectors: boolean;
    selectedRange: [number, number] | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
