import { type PolarAreaDatum, type PolarAreaPart, type PolarAreaRange, type PolarAreaScale } from './utils/polarArea';
/**
 * PolarAreaChart —— 玫瑰圖（極座標面積圖）
 *
 * 每個區段的角度一樣大，數值決定往外伸多遠。適合有循環的類別：一天 24 小時、一週 7 天、一年 12 個月 ——
 * 哪個時段特別多一眼看出來，而且頭尾相接（23 時旁邊就是 0 時）。
 *
 * - 半徑預設用平方根刻度：面積與數值成正比，大的區段不會被誇大（scale="linear" 可改線性）
 * - 資料有 group 時同一區段依組往外堆疊；圖例是切換按鈕（v-model:hidden-groups），至少留一組
 * - 滑過區段顯示 tooltip；鍵盤 Tab 進圖後可用方向鍵逐段查看，Enter 發 sector-click
 * - show-average 畫一圈虛線：各區段合計的平均，看出哪些時段高於平常
 * - selectable：點一段選取，Shift + 點（或 Shift + 方向鍵）選取連續區間，可以跨過頭尾（22 時 → 5 時）；
 *   圖下方顯示這段的合計、佔比與平均（v-model:range）
 */
export interface PolarAreaSectorEvent {
    label: string;
    index: number;
    /** 顯示中各組的合計 */
    total: number;
    /** 佔全部區段合計的比例（0～1） */
    share: number;
    parts: PolarAreaPart[];
}
export interface PolarAreaChartProps {
    data: PolarAreaDatum[];
    /** 區段順序（例如 0～23 時）；資料沒有的區段也會畫出空白 */
    order?: string[];
    /** 組別順序（由內往外堆疊） */
    groupOrder?: string[];
    /** 組別顏色（依名稱）；沒給的用預設色盤 */
    colors?: Record<string, string>;
    /** 隱藏的組（v-model:hidden-groups） */
    hiddenGroups?: string[];
    /** 半徑刻度：sqrt 面積對應數值（建議）、linear 半徑對應數值 */
    scale?: PolarAreaScale;
    /** 內圈半徑佔外圈的比例（0～0.6），中間留空 */
    innerRadius?: number;
    /** 第一個區段的起始角度（度，0 = 正上方、順時針） */
    startAngle?: number;
    /** 圖的直徑上限（px）；autoResize 時不超過容器寬度 */
    size?: number;
    /** 刻度圈與數字 */
    showGrid?: boolean;
    /** 平均線（各區段合計的平均） */
    showAverage?: boolean;
    /** 可以選取連續的區段 */
    selectable?: boolean;
    /** 選取的區間 [起, 迄]（索引，順時針，迄小於起時跨過頭尾）；v-model:range */
    range?: PolarAreaRange | null;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setRange(range: PolarAreaRange | null): void;
declare var __VLS_1: {
    tooltipData: PolarAreaSectorEvent | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<PolarAreaChartProps, {
    /** 各區段的合計與堆疊（只含顯示中的組） */
    sectors: () => import("./index.js").PolarAreaSector[];
    /** 隱藏的組名 */
    hiddenGroups: () => string[];
    /** 設定或清除選取的區間（索引） */
    setRange: typeof setRange;
    /** 選取區間的合計、佔比與平均（沒有選取時為 null） */
    rangeSummary: () => import("./index.js").PolarAreaRangeSummary | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:range": (range: PolarAreaRange | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "sector-click": (sector: PolarAreaSectorEvent) => any;
    "sector-hover": (sector: PolarAreaSectorEvent | null) => any;
    "update:hiddenGroups": (names: string[]) => any;
}, string, import("vue").PublicProps, Readonly<PolarAreaChartProps> & Readonly<{
    "onUpdate:range"?: ((range: PolarAreaRange | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onSector-click"?: ((sector: PolarAreaSectorEvent) => any) | undefined;
    "onSector-hover"?: ((sector: PolarAreaSectorEvent | null) => any) | undefined;
    "onUpdate:hiddenGroups"?: ((names: string[]) => any) | undefined;
}>, {
    title: string;
    unit: string;
    size: number;
    width: number;
    range: PolarAreaRange | null;
    order: string[];
    scale: PolarAreaScale;
    emptyText: string;
    groupOrder: string[];
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    showGrid: boolean;
    colors: Record<string, string>;
    showAverage: boolean;
    hiddenGroups: string[];
    innerRadius: number;
    startAngle: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
