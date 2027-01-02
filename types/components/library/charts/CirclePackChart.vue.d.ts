import { type CirclePackDatum, type PackNode } from './utils/circlePack';
/**
 * CirclePackChart —— 圓堆積圖
 *
 * 階層資料（廠 → 線 → 站、事業部 → 產品線 → 料號）每個節點是一個圓，子節點裝在父節點裡，
 * 最內層圓的面積和數值成正比。點一個圓就「鑽進去」放大到那一層，麵包屑隨時回到上層。
 *
 * - 第一層各一個顏色，往下沿用同一色、越深層越實
 * - 滑過任何圓看路徑、數值、佔上一層與佔全部的比例
 * - 點有子節點的圓放大（v-model:focus-path）；點葉子發 node-click；點空白或目前焦點回上一層
 * - 鍵盤：Tab 進圖後 ← → 在同層切換、Enter 放大或選取、Esc / Backspace 回上一層
 * - searchable：搜尋整棵樹的名稱（v-model:highlight），符合的圓加粗框、其他淡化，點結果放大到它所在的那一層
 */
export interface CirclePackNodeEvent {
    name: string;
    /** 從第一層到自己的名稱 */
    path: string[];
    depth: number;
    value: number;
    /** 佔上一層的比例（0～1） */
    share: number;
    /** 佔全部的比例（0～1） */
    rootShare: number;
    /** 子節點數；葉子為 0 */
    children: number;
}
export interface CirclePackChartProps {
    data: CirclePackDatum | null;
    /** 目前放大的節點路徑（v-model:focus-path）；[] = 全部 */
    focusPath?: string[];
    /** 第一層顏色（依名稱）；沒給的用預設色盤 */
    colors?: Record<string, string>;
    /** 父圓與子圓之間的間隔（px） */
    padding?: number;
    /** 直徑上限（px）；autoResize 時不超過容器寬度 */
    size?: number;
    /** 半徑小於這個值（px）不寫標籤 */
    labelMinRadius?: number;
    /** 放大動畫毫秒（使用者設定減少動態時不播） */
    duration?: number;
    /** 搜尋關鍵字（v-model:highlight） */
    highlight?: string;
    /** 顯示搜尋框 */
    searchable?: boolean;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function zoomOut(): void;
declare var __VLS_1: {
    tooltipData: CirclePackNodeEvent;
    tooltipVisible: true;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<CirclePackChartProps, {
    /** 搜尋節點名稱 */
    search: (q: string) => void;
    /** 清除搜尋 */
    clearSearch: () => void;
    /** 符合搜尋的節點（依數值由大到小） */
    matches: () => PackNode[];
    /** 放大到某個路徑；[] 回到全部 */
    zoomTo: (path: string[]) => void;
    /** 回上一層 */
    zoomOut: typeof zoomOut;
    /** 目前焦點的路徑 */
    focusPath: () => string[];
    /** 所有節點（版面座標以 1000 × 1000 計） */
    nodes: () => PackNode[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "node-click": (node: CirclePackNodeEvent) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:highlight": (query: string) => any;
    "node-hover": (node: CirclePackNodeEvent | null) => any;
    "update:focusPath": (path: string[]) => any;
}, string, import("vue").PublicProps, Readonly<CirclePackChartProps> & Readonly<{
    "onNode-click"?: ((node: CirclePackNodeEvent) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:highlight"?: ((query: string) => any) | undefined;
    "onNode-hover"?: ((node: CirclePackNodeEvent | null) => any) | undefined;
    "onUpdate:focusPath"?: ((path: string[]) => any) | undefined;
}>, {
    title: string;
    unit: string;
    size: number;
    width: number;
    highlight: string;
    emptyText: string;
    searchable: boolean;
    duration: number;
    padding: number;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    colors: Record<string, string>;
    focusPath: string[];
    labelMinRadius: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
