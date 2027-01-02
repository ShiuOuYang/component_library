import { type SpaghettiMetric, type SpaghettiRoute, type SpaghettiStation, type SpaghettiSummary } from './utils/spaghetti';
/**
 * SpaghettiDiagram —— 動線圖（人員 / 物料在廠區內的移動路線）
 *
 * 站點畫在平面圖上，每條路線依序連起來；同一段走越多趟線越粗，箭頭標方向，紅圈是動線交叉。
 * 上方是總移動距離、趟數、平均每趟、交叉與重複路段；給了改善前的路線（baseline）就能切換改善前 / 後並排比較。
 *
 * 互動：滑過路段看趟數與距離、滑過站點看進出趟數、滑過紅圈看是哪兩條路線交叉；
 * 點路段（或圖例、路線表）選取路線，點站點列出它的進出路段。鍵盤 ←→ 逐站、↑↓ 切換路線、Enter 選取站點、Esc 清除。
 */
/** tooltip slot 的資料 */
export interface SpaghettiTooltip {
    kind: 'line' | 'station' | 'crossing';
    /** 改善後（after）或改善前（before）的圖 */
    scene: 'after' | 'before';
    /** 顯示用的幾行文字 */
    lines: string[];
}
export interface SpaghettiZone {
    label: string;
    /** 左上角與大小（公尺） */
    x: number;
    y: number;
    w: number;
    h: number;
}
export interface SpaghettiDiagramProps {
    stations: SpaghettiStation[];
    /** 目前（改善後）的路線 */
    routes: SpaghettiRoute[];
    /** 改善前的路線；給了才有前後比較 */
    baseline?: SpaghettiRoute[] | null;
    /** 改善前的站點配置（布置有變動時）；不給時與 stations 相同 */
    baselineStations?: SpaghettiStation[] | null;
    /** 背景區域（倉庫、產線…） */
    zones?: SpaghettiZone[];
    /** 廠區範圍（公尺）；不給時依站點與區域決定 */
    floor?: {
        width: number;
        depth: number;
    } | null;
    /** 距離：直線或沿走道的直角距離 */
    metric?: SpaghettiMetric;
    /** 顯示哪個（v-model:view） */
    view?: 'after' | 'before' | 'compare';
    unit?: string;
    showCrossings?: boolean;
    /** 已選的路線 id（v-model:selectedRoute） */
    selectedRoute?: string | null;
    /** 已選的站點 id（v-model:selectedStation）：只亮出進出它的路段並列出明細 */
    selectedStation?: string | null;
    enableTooltip?: boolean;
    width?: number;
    /** 圖的最大高度 */
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    emptyText?: string;
}
declare var __VLS_1: {
    tooltipData: SpaghettiTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<SpaghettiDiagramProps, {
    /** 某個站點（改善後）的進出路段與趟數 */
    stationFlows: (id: string) => import(".").SpaghettiStationFlows;
    /** 目前（改善後）的統計 */
    summary: () => SpaghettiSummary;
    /** 改善前後比較（沒有 baseline 時為 null） */
    comparison: () => import(".").SpaghettiComparison | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:view": (view: "after" | "before" | "compare") => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:selectedRoute": (id: string | null) => any;
    "update:selectedStation": (id: string | null) => any;
    "route-click": (route: SpaghettiRoute) => any;
    "station-click": (station: SpaghettiStation) => any;
}, string, import("vue").PublicProps, Readonly<SpaghettiDiagramProps> & Readonly<{
    "onUpdate:view"?: ((view: "after" | "before" | "compare") => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:selectedRoute"?: ((id: string | null) => any) | undefined;
    "onUpdate:selectedStation"?: ((id: string | null) => any) | undefined;
    "onRoute-click"?: ((route: SpaghettiRoute) => any) | undefined;
    "onStation-click"?: ((station: SpaghettiStation) => any) | undefined;
}>, {
    title: string;
    view: "after" | "before" | "compare";
    unit: string;
    width: number;
    height: number;
    emptyText: string;
    baseline: SpaghettiRoute[] | null;
    zones: SpaghettiZone[];
    autoResize: boolean;
    debounceDelay: number;
    enableTooltip: boolean;
    metric: SpaghettiMetric;
    baselineStations: SpaghettiStation[] | null;
    floor: {
        width: number;
        depth: number;
    } | null;
    showCrossings: boolean;
    selectedRoute: string | null;
    selectedStation: string | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
