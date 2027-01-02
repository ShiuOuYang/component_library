import { type TreemapNode } from './utils/treemap';
/**
 * SunburstChart —— 旭日圖
 *
 * 用途：階層的佔比，一次看好幾層 —— 不良類別 → 原因 → 站別、成本 → 科目 → 細項。角度是數量，越外圈越細。
 * 資料格式與 TreemapChart 相同（TreemapNode）。
 *
 * - 點有子節點的弧往下鑽，點中央或麵包屑回上層（v-model:path）
 * - 滑過時標出這一支的路徑（其他淡化），提示顯示佔目前節點與佔上一層的比例
 * - 顏色：最內圈每個節點一個類別色，外圈沿用、越外越淡
 * - 鍵盤：Tab 進入後 ← → 同一圈移動、↑ 往外、↓ 往內，Enter 往下鑽，Esc / Backspace 回上層
 */
interface SunburstChartProps {
    data: TreemapNode;
    /** 一次畫幾圈 */
    levels?: number;
    /** v-model:path：目前在中央的節點 */
    path?: string[];
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    emptyText?: string;
    /** v-model:highlight：搜尋關鍵字；名稱包含它的節點加框，其他淡化，並列出所在位置 */
    highlight?: string;
    /** 顯示搜尋框 */
    searchable?: boolean;
}
declare function up(): void;
declare const __VLS_export: import("vue").DefineComponent<SunburstChartProps, {
    up: typeof up;
    reset: () => void;
    drillTo: (path: string[]) => void;
    /** 搜尋名稱（同 v-model:highlight） */
    search: (q: string) => void;
    /** 清除搜尋 */
    clearSearch: () => void;
    /** 目前的搜尋結果 */
    matches: () => import(".").TreemapMatch[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "node-click": (node: TreemapNode, path: string[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:path": (path: string[]) => any;
    "update:highlight": (query: string) => any;
}, string, import("vue").PublicProps, Readonly<SunburstChartProps> & Readonly<{
    "onNode-click"?: ((node: TreemapNode, path: string[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:path"?: ((path: string[]) => any) | undefined;
    "onUpdate:highlight"?: ((query: string) => any) | undefined;
}>, {
    title: string;
    path: string[];
    unit: string;
    width: number;
    height: number;
    highlight: string;
    emptyText: string;
    searchable: boolean;
    levels: number;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
