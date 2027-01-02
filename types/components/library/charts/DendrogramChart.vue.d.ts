import { type DendroLinkage, type DendroMetric, type DendroNode } from './utils/dendrogram';
/**
 * DendrogramChart —— 樹狀分群圖（階層分群）
 *
 * 每個項目一組數值（例如每台機台的溫度、壓力、Cycle Time、不良率），由下而上把最相近的合併成一棵樹：
 * 找出「行為相似的機台」「參數相近的批次」，切在某個距離就分成幾群。
 *
 * - 預設先把每個欄位標準化（單位不同的參數才能一起比）；距離可選歐氏距離或 1 − 相關係數，合併方式可選平均、最遠、最近
 * - clusters 指定群數，或 cutHeight（v-model）指定切的距離；點或拖曳下方距離軸移動切線，標題列的 − ＋ 調整群數
 * - 滑過樹枝看合併距離與成員，滑過一列看所屬群、最相近的項目與原始數值
 * - 點一列選取（v-model:selected），從它到樹根的路徑加粗；鍵盤：↑ ↓ 換列、Enter 選取、＋ − 調整群數、← → 移動切線、Esc 關閉
 * - show-profile：列出每一群哪些欄位偏高或偏低（與全部平均差幾個標準差）
 * - show-quality：分群清楚度（輪廓係數）、建議的群數、比較像別群的項目
 * - method-switchable：切換合併方式與距離（v-model:linkage、v-model:metric），群數不變
 * - 附隱藏的完整資料表給螢幕閱讀器
 */
/** 一個項目（葉節點） */
export interface DendrogramLeaf {
    key: string;
    /** 所屬群（1 起算，依畫面由上而下） */
    cluster: number;
    /** 最相近的項目與距離 */
    nearest: {
        key: string;
        distance: number;
    } | null;
    datum: Record<string, any>;
}
/** 提示框的資料 */
export type DendrogramTooltip = {
    kind: 'leaf';
    leaf: DendrogramLeaf;
} | {
    kind: 'node';
    node: DendroNode;
};
export interface DendrogramChartProps {
    /** 每列一個項目，例如 { machine: 'M-01', temp: 182, pressure: 5.1, cycle: 41 } */
    data: Record<string, any>[];
    labelField?: string;
    /** 數值欄位；空陣列時用第一列所有數值欄位 */
    fields?: string[];
    /** 欄位的顯示名稱（提示框用） */
    fieldLabels?: Record<string, string>;
    /** 先把每個欄位標準化成平均 0、標準差 1 */
    standardize?: boolean;
    linkage?: DendroLinkage;
    metric?: DendroMetric;
    /** 顯示合併方式與距離的切換（v-model:linkage、v-model:metric） */
    methodSwitchable?: boolean;
    /** 列出每一群的特徵：哪些欄位偏高、偏低 */
    showProfile?: boolean;
    /** 列出分群清楚度與建議的群數 */
    showQuality?: boolean;
    /** 群數（沒給 cutHeight 時用） */
    clusters?: number | null;
    /** 切的距離（v-model:cutHeight）；優先於 clusters */
    cutHeight?: number | null;
    /** 選取的項目（v-model:selected） */
    selected?: string | null;
    /** 群的顏色；未指定時用類別色 */
    colors?: string[] | null;
    rowHeight?: number;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 距離軸名稱 */
    distanceLabel?: string;
    /** 距離的格式 */
    valueFormat?: ((value: number) => string) | null;
    labelFormat?: ((label: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setLinkage(v: DendroLinkage): void;
declare function setMetric(v: DendroMetric): void;
declare function setClusters(k: number): void;
declare var __VLS_1: {
    tooltipData: DendrogramTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<DendrogramChartProps, {
    /** 分群樹 */
    tree: () => DendroNode | null;
    /** 目前的分群（每群是項目名稱的陣列，依畫面由上而下） */
    clusters: () => string[][];
    /** 目前切的距離 */
    cutHeight: () => number | null;
    /** 改成幾群 */
    setClusters: typeof setClusters;
    /** 切換合併方式、距離（群數不變） */
    setLinkage: typeof setLinkage;
    setMetric: typeof setMetric;
    /** 每一群的特徵 */
    profiles: () => import("./index.js").ClusterProfile[];
    /** 分群清楚度與每個項目的輪廓係數 */
    quality: () => import("./index.js").ClusterQuality | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (key: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "node-hover": (node: DendroNode | null) => any;
    "leaf-hover": (leaf: DendrogramLeaf | null) => any;
    "leaf-click": (leaf: DendrogramLeaf) => any;
    "update:cutHeight": (value: number) => any;
    "update:linkage": (linkage: DendroLinkage) => any;
    "update:metric": (metric: DendroMetric) => any;
    "clusters-change": (clusters: string[][]) => any;
}, string, import("vue").PublicProps, Readonly<DendrogramChartProps> & Readonly<{
    "onUpdate:selected"?: ((key: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onNode-hover"?: ((node: DendroNode | null) => any) | undefined;
    "onLeaf-hover"?: ((leaf: DendrogramLeaf | null) => any) | undefined;
    "onLeaf-click"?: ((leaf: DendrogramLeaf) => any) | undefined;
    "onUpdate:cutHeight"?: ((value: number) => any) | undefined;
    "onUpdate:linkage"?: ((linkage: DendroLinkage) => any) | undefined;
    "onUpdate:metric"?: ((metric: DendroMetric) => any) | undefined;
    "onClusters-change"?: ((clusters: string[][]) => any) | undefined;
}>, {
    title: string;
    standardize: boolean;
    selected: string | null;
    clusters: number | null;
    width: number;
    emptyText: string;
    rowHeight: number;
    fields: string[];
    fieldLabels: Record<string, string>;
    autoResize: boolean;
    debounceDelay: number;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    colors: string[] | null;
    metric: DendroMetric;
    methodSwitchable: boolean;
    labelFormat: ((label: string) => string) | null;
    linkage: DendroLinkage;
    showProfile: boolean;
    showQuality: boolean;
    cutHeight: number | null;
    distanceLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
