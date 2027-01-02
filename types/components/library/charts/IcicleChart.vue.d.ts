import { type IcicleDatum, type IcicleNode } from './utils/icicle';
/**
 * IcicleChart —— 冰柱圖（可點擊往下鑽的階層分解）
 *
 * 每一層是一欄、由左往右拆開，矩形高度和數值成正比：
 * 廠 → 線 → 站的停機分鐘、事業部 → 產品 → 料號的營收、不良類別 → 原因 → 細項。
 * 和旭日圖相比，長方形的長度比扇形角度好比較，名稱也比較放得下。
 *
 * - 點有子層的矩形放大到那一層（它佔滿整個高度、移到最左欄），點最左欄或麵包屑回上層；可 v-model:focus-path
 * - 一次最多顯示 levels 欄，更深的層級放大後才出現；窄螢幕最多兩欄。最左的焦點欄只佔半欄寬
 * - 滑過矩形強調它的祖先與子孫、看 tooltip（上層路徑、數值、佔上一層 / 佔全部）
 * - 鍵盤：Tab 進入後 ← → 往上一層 / 往下一層、↑ ↓ 同一欄上下移動、Enter 放大、Esc 回上一層；
 *   附隱藏的資料表（目前焦點的組成）給螢幕閱讀器
 * - searchable：搜尋整棵樹的名稱（v-model:highlight），符合的加框、其他淡化，點結果跳到它所在的那一層
 */
export interface IcicleChartProps {
    data: IcicleDatum | null;
    /** 目前放大的路徑（不含根），例如 ['A 廠', '2 線']；可 v-model:focus-path */
    focusPath?: string[];
    /** 一次最多顯示幾欄（含最左的焦點欄） */
    levels?: number;
    /** 第一層的類別色；不給時用圖表預設色 */
    colors?: string[] | null;
    /** 放大動畫長度（毫秒）；使用者設定減少動態時不播放 */
    duration?: number;
    /** 搜尋關鍵字（v-model:highlight） */
    highlight?: string;
    /** 顯示搜尋框 */
    searchable?: boolean;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function zoomOut(): boolean;
declare var __VLS_1: {
    tooltipData: IcicleNode | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<IcicleChartProps, {
    /** 放大到某個路徑（不含根）；找不到時停在最近的祖先 */
    zoomTo: (path: string[]) => void;
    /** 回上一層；已在最上層時回傳 false */
    zoomOut: typeof zoomOut;
    /** 目前焦點的路徑 */
    focusPath: () => string[];
    /** 所有節點（含版面位置） */
    nodes: () => IcicleNode[];
    /** 搜尋節點名稱 */
    search: (q: string) => void;
    /** 清除搜尋 */
    clearSearch: () => void;
    /** 符合搜尋的節點（依數值由大到小） */
    matches: () => IcicleNode[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "node-click": (node: IcicleNode) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:highlight": (query: string) => any;
    "node-hover": (node: IcicleNode | null) => any;
    "update:focusPath": (path: string[]) => any;
}, string, import("vue").PublicProps, Readonly<IcicleChartProps> & Readonly<{
    "onNode-click"?: ((node: IcicleNode) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:highlight"?: ((query: string) => any) | undefined;
    "onNode-hover"?: ((node: IcicleNode | null) => any) | undefined;
    "onUpdate:focusPath"?: ((path: string[]) => any) | undefined;
}>, {
    title: string;
    unit: string;
    width: number;
    height: number;
    highlight: string;
    emptyText: string;
    searchable: boolean;
    duration: number;
    levels: number;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    colors: string[] | null;
    focusPath: string[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
