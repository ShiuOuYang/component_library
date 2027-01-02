import { type WheelZoomModifier } from './utils/largeData';
import { type NetworkGraphData, type NetworkLinkInput, type NetworkNode, type NetworkNodeInput } from './utils/network';
/**
 * NetworkGraph —— 關係圖（力導向網路圖）
 *
 * 用途：設備與子系統的相依關係、物料共用、人員協作、警報之間的關聯。節點大小 = 數值（或連線數）、
 * 線寬 = 權重、顏色 = 群組（同群組會聚在一起）。
 *
 * - 滑過 / 點選節點：高亮它與相鄰節點、其他淡化；點選後 Shift + 點另一個節點，或打開「找最短路徑」依序點兩個節點：顯示兩者間最短路徑
 * - 拖曳節點：鄰居跟著調整，放開後釘住（雙擊放開）；拖曳空白處平移、Ctrl + 滾輪縮放、按鈕放大縮小與全覽
 * - 點圖例隱藏某個群組；節點多時（canvasThreshold）改用 Canvas 繪製
 * - 鍵盤：Tab 進入後方向鍵依連線數順序移動、Enter 選取、Escape 取消、Alt + 方向鍵搬動節點（加 Shift 一次多搬一點）、
 *   Delete 放開釘住的節點；放大後走到畫面外的節點，畫面會跟過去。附隱藏的資料表給螢幕閱讀器
 */
interface NetworkGraphProps {
    nodes: NetworkNodeInput[];
    links: NetworkLinkInput[];
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 有方向（畫箭頭；重複連線依方向分開合併） */
    directed?: boolean;
    /** 節點大小依據：auto = 有 value 用 value，否則用連線數 */
    sizeBy?: 'auto' | 'value' | 'degree' | 'none';
    /** 節點半徑範圍 [最小, 最大] */
    nodeSize?: [number, number];
    /** 線寬範圍 [最小, 最大] */
    linkWidth?: [number, number];
    /** 名稱：auto = 大節點、放大或高亮時顯示 */
    labels?: 'auto' | 'always' | 'never';
    /** 群組顏色（沒給的用類別色） */
    groupColors?: Record<string, string>;
    /** 同群組聚集的力道（0 不聚集） */
    groupPull?: number;
    /** 連線基本長度 */
    linkDistance?: number;
    /** 版面計算次數 */
    iterations?: number;
    /** 節點數超過時改用 Canvas */
    canvasThreshold?: number;
    /** 選取的節點（v-model:selected） */
    selected?: string | null;
    /** 滾輪縮放要按住的鍵 */
    wheelZoomModifier?: WheelZoomModifier;
    /** v-model:highlight：搜尋關鍵字；名稱（或 id）包含它的節點加框、其他淡化，下方列出結果 */
    highlight?: string;
    /** 顯示搜尋框 */
    searchable?: boolean;
    /** 數值格式 */
    valueFormat?: ((value: number) => string) | null;
    emptyText?: string;
}
declare function findPath(from: string, to: string): string[] | null;
declare function fit(): void;
declare function zoomBy(factor: number, cx?: number, cy?: number): void;
declare const __VLS_export: import("vue").DefineComponent<NetworkGraphProps, {
    /** 縮放到看得到全部節點 */
    fit: typeof fit;
    /** 放大（> 1）或縮小（< 1） */
    zoomBy: typeof zoomBy;
    /** 兩個節點間最短路徑並高亮；不連通時回傳 null */
    showPath: typeof findPath;
    /** 重新排版（清掉釘住的位置） */
    relayout: () => void;
    /** 目前的節點與連線（含位置） */
    graph: () => NetworkGraphData;
    /** 目前的縮放與位移（畫面座標 = 節點座標 × k + x / y） */
    view: () => {
        k: number;
        x: number;
        y: number;
    };
    /** 搜尋名稱（同 v-model:highlight） */
    search: (q: string) => void;
    /** 清除搜尋 */
    clearSearch: () => void;
    /** 目前的搜尋結果 */
    matches: () => NetworkNode[];
    /** 選取某個節點並移到畫面中央 */
    focusNode: (id: string) => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    path: (path: string[] | null) => any;
    "update:selected": (id: string | null) => any;
    "node-click": (node: {
        id: string;
        label: string;
        group: string | null;
        value: number;
        degree: number;
    }) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:highlight": (query: string) => any;
    "dropped-links": (links: NetworkLinkInput[]) => any;
}, string, import("vue").PublicProps, Readonly<NetworkGraphProps> & Readonly<{
    onPath?: ((path: string[] | null) => any) | undefined;
    "onUpdate:selected"?: ((id: string | null) => any) | undefined;
    "onNode-click"?: ((node: {
        id: string;
        label: string;
        group: string | null;
        value: number;
        degree: number;
    }) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:highlight"?: ((query: string) => any) | undefined;
    "onDropped-links"?: ((links: NetworkLinkInput[]) => any) | undefined;
}>, {
    title: string;
    selected: string | null;
    labels: "auto" | "always" | "never";
    width: number;
    height: number;
    highlight: string;
    emptyText: string;
    searchable: boolean;
    nodeSize: [number, number];
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    wheelZoomModifier: WheelZoomModifier;
    canvasThreshold: number;
    directed: boolean;
    sizeBy: "auto" | "value" | "degree" | "none";
    linkWidth: [number, number];
    groupColors: Record<string, string>;
    groupPull: number;
    linkDistance: number;
    iterations: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
