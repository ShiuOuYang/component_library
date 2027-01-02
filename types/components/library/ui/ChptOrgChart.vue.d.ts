import { type OrgNode } from '../shared/orgChart';
/**
 * ChptOrgChart - 組織圖
 *
 * 組織架構、產線責任歸屬、簽核層級。由上往下（vertical）或由左往右（horizontal）的樹狀版面；
 * 節點可展開收合（顯示底下有幾個）、拖曳平移、Ctrl + 滾輪 / 雙指 / 按鈕縮放；
 * 搜尋會展開上層並把結果移到畫面中央；方向鍵沿著樹移動；可匯出 PNG。節點內容可用 #node slot 自訂。
 */
export interface ChptOrgChartProps {
    /** 樹狀資料（可以有多個根節點）；平面清單請先用 orgFromFlat() 轉換 */
    data: OrgNode | OrgNode[];
    orientation?: 'vertical' | 'horizontal';
    /** 選取的節點 id（v-model:selected） */
    selected?: string | number | null;
    /** 一開始展開到第幾層（0 = 只有根節點） */
    defaultExpandDepth?: number;
    nodeWidth?: number;
    nodeHeight?: number;
    /** 兄弟節點之間的距離 */
    gapX?: number;
    /** 上下層之間的距離 */
    gapY?: number;
    /** 畫布高度（px） */
    height?: number;
    searchable?: boolean;
    searchPlaceholder?: string;
    /** 搜尋比對的欄位 */
    searchFields?: string[];
    /** 顯示下載 PNG 按鈕 */
    exportable?: boolean;
    /** 下載的檔名（不含副檔名） */
    exportName?: string;
    minZoom?: number;
    maxZoom?: number;
    /** 組織圖名稱（螢幕閱讀器） */
    label?: string;
    emptyText?: string;
    /**
     * 自訂節點的無障礙名稱（預設「名稱，職稱，直屬 N 個」）。用 #node slot 顯示了其他文字（例如人數）時傳這個，
     * 讓名稱以卡片上看得到的文字開頭（WCAG 2.5.3：語音操作照著念才點得到）
     */
    nodeLabel?: (node: OrgNode, children: number) => string;
}
declare function expandAll(): void;
declare function collapseAll(): void;
declare function fitAll(): void;
declare function exportPng(scale?: number): Promise<Blob | null>;
declare var __VLS_1: {
    node: OrgNode;
    depth: number;
    expanded: boolean;
    selected: boolean;
    match: boolean;
    descendants: number;
};
type __VLS_Slots = {} & {
    node?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptOrgChartProps, {
    expandAll: typeof expandAll;
    collapseAll: typeof collapseAll;
    /** 展開上層並把節點移到畫面中央 */
    reveal: (id: string | number) => void;
    expand: (id: string | number) => void;
    collapse: (id: string | number) => void;
    fit: typeof fitAll;
    zoomIn: () => void;
    zoomOut: () => void;
    /** 以預設節點樣式輸出 PNG */
    exportPng: typeof exportPng;
    /** 目前的版面（節點位置、連線） */
    layout: () => import("../core").OrgLayout;
    /** 目前展開的節點 id */
    expandedKeys: () => string[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    collapse: (node: OrgNode) => any;
    "update:selected": (id: string | number | null) => any;
    "node-click": (node: OrgNode) => any;
    expand: (node: OrgNode) => any;
}, string, import("vue").PublicProps, Readonly<ChptOrgChartProps> & Readonly<{
    onCollapse?: ((node: OrgNode) => any) | undefined;
    "onUpdate:selected"?: ((id: string | number | null) => any) | undefined;
    "onNode-click"?: ((node: OrgNode) => any) | undefined;
    onExpand?: ((node: OrgNode) => any) | undefined;
}>, {
    label: string;
    selected: string | number | null;
    searchPlaceholder: string;
    height: number;
    emptyText: string;
    searchable: boolean;
    nodeWidth: number;
    nodeHeight: number;
    orientation: "vertical" | "horizontal";
    gapX: number;
    gapY: number;
    defaultExpandDepth: number;
    searchFields: string[];
    exportable: boolean;
    exportName: string;
    minZoom: number;
    maxZoom: number;
    nodeLabel: (node: OrgNode, children: number) => string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
