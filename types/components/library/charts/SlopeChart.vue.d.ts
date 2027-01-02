import { type SlopeDatum, type SlopeDirection, type SlopeItem } from './utils/slope';
/**
 * SlopeChart —— 斜率圖
 *
 * 每個項目在「前期」「本期」兩條直軸上各一點，連成一條線：一眼看出誰進步、誰退步、排名怎麼換。
 * 適合比較兩個時間點（上月 vs 本月良率、改善前 vs 改善後 Cycle Time、去年 vs 今年各廠能耗）。
 *
 * - higherIsBetter 決定好壞顏色（改善 / 惡化），null 時只看方向；變化在 flatThreshold 以內算持平
 * - 兩側標籤擠在一起時自動上下推開，並畫引線指回原本的點
 * - 上方圖例可隱藏「上升 / 下降 / 持平」其中幾類，剩下的標籤會重新排開
 * - 滑過線看 tooltip（前後值、變化量、變化比例），點擊選取（可複選，v-model:selected）
 * - 鍵盤：Tab 進入後 ↑ ↓ 依本期位置逐項移動、Home / End、Enter 選取、Esc 先關閉 tooltip 再清除選取；附隱藏的資料表給螢幕閱讀器
 * - 隱藏的方向可 v-model:hiddenDirections；showMovers 列出改善 / 惡化最多的項目；選取兩項以上時顯示前後平均
 */
export interface SlopeChartProps {
    data: SlopeDatum[];
    /** 左側欄名；不給時用「前期」 */
    fromLabel?: string;
    /** 右側欄名；不給時用「本期」 */
    toLabel?: string;
    /** true：上升是改善；false：下降是改善（不良率、工時）；null：不分好壞 */
    higherIsBetter?: boolean | null;
    /** 變化量的絕對值小於等於這個值時算持平 */
    flatThreshold?: number;
    /** 右側標籤後面附上變化：pct 比例、abs 變化量、none 不附（寬度小於 480px 時不附，tooltip 裡有） */
    deltaLabel?: 'pct' | 'abs' | 'none';
    /** 數值範圍；不給時依資料 */
    domain?: [number, number] | null;
    /** 標籤之間最小的垂直距離（px） */
    labelGap?: number;
    /** 選取的項目名稱（可 v-model:selected） */
    selected?: string[];
    /** 隱藏的變化方向（可 v-model:hiddenDirections） */
    hiddenDirections?: SlopeDirection[];
    /** 圖下方列出改善 / 惡化（不分好壞時為上升 / 下降）最多的項目 */
    showMovers?: boolean;
    /** 每一組列出幾項 */
    moverCount?: number;
    width?: number;
    /** 高度；0 = 依項目數自動 */
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare var __VLS_1: {
    tooltipData: SlopeItem | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<SlopeChartProps, {
    /** 整理後的項目（含變化量、方向、好壞） */
    items: () => SlopeItem[];
    /** 上升 / 下降 / 持平的數量與變化最大的項目 */
    summary: () => import("./index.js").SlopeSummary;
    /** 改善 / 惡化（或上升 / 下降）最多的項目（依目前顯示的方向） */
    movers: () => {
        gains: SlopeItem[];
        losses: SlopeItem[];
    };
    /** 選取項目的前後平均（沒有選取時為 null） */
    selectionStats: () => import("./index.js").SlopeSelectionStats | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (names: string[]) => any;
    "item-click": (item: SlopeItem) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "item-hover": (item: SlopeItem | null) => any;
    "update:hiddenDirections": (directions: SlopeDirection[]) => any;
}, string, import("vue").PublicProps, Readonly<SlopeChartProps> & Readonly<{
    "onUpdate:selected"?: ((names: string[]) => any) | undefined;
    "onItem-click"?: ((item: SlopeItem) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onItem-hover"?: ((item: SlopeItem | null) => any) | undefined;
    "onUpdate:hiddenDirections"?: ((directions: SlopeDirection[]) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string[];
    width: number;
    height: number;
    emptyText: string;
    higherIsBetter: boolean | null;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    domain: [number, number] | null;
    fromLabel: string;
    toLabel: string;
    flatThreshold: number;
    deltaLabel: "pct" | "abs" | "none";
    labelGap: number;
    hiddenDirections: SlopeDirection[];
    showMovers: boolean;
    moverCount: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
