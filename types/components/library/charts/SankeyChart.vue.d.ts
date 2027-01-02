import { type SankeyLinkInput, type SankeyNodeInput } from './utils/sankey';
/**
 * SankeyChart —— 流向圖（桑基圖）
 *
 * 用途：數量「從哪裡流到哪裡」—— 投入在各站之間的流向與損失、不良品的處置去向（重工 / 報廢 / 讓步放行）、
 * 物料從倉庫到各線。線寬就是數量，一眼看出大宗流向與漏掉的部分。
 *
 * - 欄依流向自動排（最長路徑），垂直位置來回調整減少交叉；有循環的連線會被略過（cycle 事件回報）
 * - 滑過節點：高亮經過它的所有上下游流向；滑過連線：高亮它與它的上下游
 * - tooltip 顯示數量與佔來源流出的比例
 * - selectable：點節點「追蹤」它的上下游（v-model:selected），圖下方寫出源頭與終點數、流入流出與未流出的損失；再點一次或按清除取消
 * - tooltip 另列「未流出」（流入大於流出的差，例如報廢）與連線佔目標流入的比例；可用 tooltip 插槽自訂
 * - 鍵盤：Tab 進入後 ↑↓ 同一欄、←→ 沿最大流量到上下游，Enter 等同點擊（selectable 時切換追蹤），Esc 先關提示再取消追蹤；目前的節點以 aria-live 念出。
 *   再按一次 Tab 到連線，方向鍵一樣是同一段的上一條、下一條與上下游最大的那一條
 * - 附一份隱藏的資料表給螢幕閱讀器（每一條流向）
 */
interface SankeyChartProps {
    nodes: SankeyNodeInput[];
    links: SankeyLinkInput[];
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 單位（tooltip 與數值後面） */
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    nodeWidth?: number;
    nodePadding?: number;
    /** justify：終點都放最後一欄；left：每個節點放最早能放的欄 */
    align?: 'justify' | 'left';
    /** 連線顏色：跟來源、跟目標、或一律中性灰 */
    linkColor?: 'source' | 'target' | 'neutral';
    /** 節點名稱後面顯示數量 */
    showValues?: boolean;
    /** 點節點追蹤上下游（固定高亮） */
    selectable?: boolean;
    /** 追蹤中的節點 id（v-model:selected） */
    selected?: string | null;
    emptyText?: string;
}
/** tooltip 插槽的資料 */
export interface SankeyTooltip {
    kind: 'node' | 'link';
    /** 節點 id，或連線的「來源 id->目標 id」 */
    id: string;
    lines: string[];
    value: number;
    /** 節點：流入大於流出的差；連線：null */
    loss: number | null;
}
declare var __VLS_1: {
    tooltipData: SankeyTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<SankeyChartProps, {
    /** 目前的版面（節點與連線的位置），自訂繪製或測試用 */
    layout: () => import("./index.js").SankeyLayout;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (id: string | null) => any;
    "node-click": (node: {
        id: string;
        label: string;
        value: number;
    }) => any;
    cycle: (links: SankeyLinkInput[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "link-click": (link: {
        source: string;
        target: string;
        value: number;
    }) => any;
}, string, import("vue").PublicProps, Readonly<SankeyChartProps> & Readonly<{
    "onUpdate:selected"?: ((id: string | null) => any) | undefined;
    "onNode-click"?: ((node: {
        id: string;
        label: string;
        value: number;
    }) => any) | undefined;
    onCycle?: ((links: SankeyLinkInput[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onLink-click"?: ((link: {
        source: string;
        target: string;
        value: number;
    }) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    width: number;
    height: number;
    align: "justify" | "left";
    emptyText: string;
    nodeWidth: number;
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    showValues: boolean;
    nodePadding: number;
    linkColor: "source" | "target" | "neutral";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
