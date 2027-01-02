import { type TreemapMatch, type TreemapNode } from './utils/treemap';
/**
 * TreemapChart —— 矩形樹圖
 *
 * 用途：階層的組成 —— 不良依「廠 → 線 → 站 → 不良代碼」、成本依「部門 → 科目」、庫存依「倉 → 料號」。
 * 面積是數量，一眼看出哪一塊最大；顏色可以是分組，或另一個指標（不良率、成長率）。
 *
 * - 一次畫一層（levels=2 時兩層，第一層有標題列）；點有子節點的方塊往下鑽，麵包屑回上層（v-model:path）
 * - colorBy='group'：每個子節點一個類別色；'metric'：依 metric 的連續色階（metricCenter 設定時為發散色階）
 * - 放不下的方塊不放文字（滑過看提示）；文字有底色描邊，在任何顏色上都看得清楚
 * - 鍵盤：Tab 進入後方向鍵依位置移動、Enter 往下鑽、Esc / Backspace 回上層
 * - 附隱藏的資料表（目前這一層的名稱、數量、佔比、指標）
 */
interface TreemapChartProps {
    /** 根節點 */
    data: TreemapNode;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 一次畫幾層 */
    levels?: 1 | 2;
    /** v-model:path：目前所在的節點（每層的 id 或 name） */
    path?: string[];
    colorBy?: 'group' | 'metric';
    /** 指標的範圍；不給時依資料 */
    metricDomain?: [number, number] | null;
    /** 發散色階的中心（例如目標值）；null 為連續色階 */
    metricCenter?: number | null;
    /** 色階兩端的顏色（任何 CSS 顏色）：low 只用於發散色階 */
    metricColors?: {
        low?: string;
        high?: string;
    };
    metricLabel?: string;
    metricFormat?: ((value: number) => string) | null;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    emptyText?: string;
    /** v-model:highlight：搜尋關鍵字；名稱包含它的方塊加框，其他淡化，並列出位置（整棵樹都會找） */
    highlight?: string;
    /** 顯示搜尋框 */
    searchable?: boolean;
}
declare function up(): void;
declare const __VLS_export: import("vue").DefineComponent<TreemapChartProps, {
    /** 回上一層 */
    up: typeof up;
    /** 回到最上層 */
    reset: () => void;
    /** 前往某個節點 */
    drillTo: (path: string[]) => void;
    /** 搜尋名稱（同 v-model:highlight） */
    search: (q: string) => void;
    /** 清除搜尋 */
    clearSearch: () => void;
    /** 目前的搜尋結果 */
    matches: () => TreemapMatch[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "node-click": (node: TreemapNode, path: string[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:path": (path: string[]) => any;
    "update:highlight": (query: string) => any;
}, string, import("vue").PublicProps, Readonly<TreemapChartProps> & Readonly<{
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
    levels: 1 | 2;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    colorBy: "group" | "metric";
    metricDomain: [number, number] | null;
    metricCenter: number | null;
    metricColors: {
        low?: string;
        high?: string;
    };
    metricLabel: string;
    metricFormat: ((value: number) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
