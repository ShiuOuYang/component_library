import { type ChordGroupStats, type ChordHiddenLinks, type ChordLink } from './utils/chord';
/**
 * ChordDiagram —— 和弦圖
 *
 * 一組對象（部門、工站、倉庫）彼此之間的往來：外圈每段弧是一個對象（長度 = 總量），弧之間的帶子是流量。
 * 適合「互相往來」的關係 —— 部門之間的支援工時、「發現站 → 責任站」的不良轉嫁、倉庫之間的調撥。
 * 有先後階段的流程請改用流向圖（SankeyChart）。
 *
 * - directed（預設）：帶子是箭頭，顏色跟著來源；false 時每對只畫一條帶子、兩端寬度各代表一個方向
 * - 滑過弧：只亮跟它有往來的帶子，tooltip 列出流出、流入與主要往來對象；滑過帶子看兩個方向的量
 * - 點弧固定聚焦（v-model:selected，再點一次取消）；點帶子發 link-click
 * - 鍵盤 Tab 進圖後：← → 換對象、↑ ↓ 逐條看該對象的帶子，Enter 選取，Esc 取消
 * - detailPanel：選取對象後列出流出、流入、淨流量與往來對象；點往來對象固定高亮兩者之間的帶子
 * - minValue（v-model:minValue）隱藏較小的往來，thresholdControl 顯示滑桿與隱藏了多少
 */
export interface ChordLinkEvent {
    source: string;
    target: string;
    /** source → target */
    value: number;
    /** target → source（沒有時為 0） */
    reverse: number;
}
export type ChordTooltip = {
    kind: 'group';
    group: ChordGroupStats;
} | {
    kind: 'link';
    link: ChordLinkEvent;
};
export interface ChordDiagramProps {
    links: ChordLink[];
    /** 對象順序；資料沒出現的也會畫（量為 0 時只佔間隔） */
    order?: string[];
    /** 依名稱指定顏色；沒給的用預設色盤 */
    colors?: Record<string, string>;
    /** 有方向（箭頭帶子） */
    directed?: boolean;
    /** 保留自己到自己的量 */
    includeSelf?: boolean;
    /** 聚焦的對象（v-model:selected） */
    selected?: string | null;
    /** 弧之間的間隔（弧度） */
    padAngle?: number;
    /** 圖的直徑上限（px）；autoResize 時不超過容器寬度 */
    size?: number;
    /** 弧的厚度（px） */
    arcWidth?: number;
    /** tooltip 列出幾個往來對象 */
    tooltipPartners?: number;
    /** 選取對象後在圖下方顯示明細與往來對象 */
    detailPanel?: boolean;
    /** 隱藏量小於它的往來（v-model:minValue）；外圈的弧不變 */
    minValue?: number;
    /** 顯示最小流量滑桿 */
    thresholdControl?: boolean;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function clearSelection(): void;
declare function setMinValue(v: number): void;
declare var __VLS_1: {
    tooltipData: ChordTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChordDiagramProps, {
    /** 對象名稱與流量矩陣（matrix[i][j] = i → j） */
    matrix: () => import("./index.js").ChordData;
    /** 某個對象的流入、流出與往來對象 */
    groupStats: (name: string) => ChordGroupStats | null;
    /** 設定最小流量門檻 */
    setMinValue: typeof setMinValue;
    /** 門檻隱藏的往來（條數、合計量） */
    hiddenLinks: () => ChordHiddenLinks;
    /** 取消選取 */
    clearSelection: typeof clearSelection;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (name: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "link-click": (link: ChordLinkEvent) => any;
    "group-click": (group: ChordGroupStats) => any;
    "group-hover": (group: ChordGroupStats | null) => any;
    "link-hover": (link: ChordLinkEvent | null) => any;
    "update:minValue": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<ChordDiagramProps> & Readonly<{
    "onUpdate:selected"?: ((name: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onLink-click"?: ((link: ChordLinkEvent) => any) | undefined;
    "onGroup-click"?: ((group: ChordGroupStats) => any) | undefined;
    "onGroup-hover"?: ((group: ChordGroupStats | null) => any) | undefined;
    "onLink-hover"?: ((link: ChordLinkEvent | null) => any) | undefined;
    "onUpdate:minValue"?: ((value: number) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    size: number;
    width: number;
    order: string[];
    emptyText: string;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    colors: Record<string, string>;
    directed: boolean;
    includeSelf: boolean;
    padAngle: number;
    arcWidth: number;
    tooltipPartners: number;
    detailPanel: boolean;
    minValue: number;
    thresholdControl: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
