import { type FunnelRow, type FunnelStep } from './utils/bullet';
/**
 * YieldFunnel —— 良率漏斗（各站剩下多少）
 *
 * 依製程順序列出每一站通過後的數量：長條寬度是數量、兩站之間標出站良率與損失數，
 * 標題列是直通率（RTY = 最後一站 / 投入）。損失最多的那一站以紅字與「最大損失」標籤標出 ——
 * 改善要先從那一站下手。
 *
 * - align：'left' 長條靠左（好比較長度）；'center' 置中（漏斗外觀）
 * - 綁 @step-click 時每一站變成按鈕（點下去看該站的不良明細）
 * - 滑過或聚焦一站顯示提示框：站良率、累計、損失與佔總損失比例，以及「這站改善到 100% 時直通率會變多少」
 * - selectable：點站選取（v-model:selected-keys），下方顯示「選取的站都改善到 100% 時」的直通率
 * - 整張圖只有一個 Tab 停點，↑ ↓ / Home / End 逐站、Esc 關閉提示
 */
/** tooltip 插槽拿到的資料 */
export interface YieldFunnelTooltip {
    step: FunnelStep;
    row: FunnelRow;
    index: number;
    /** 這一站良率改善到 100% 時的直通率；第一站或沒有損失時為 null */
    rtyIfFixed: number | null;
}
interface YieldFunnelProps {
    /** 依製程順序；第一站的 count 是投入數 */
    steps: FunnelStep[];
    title?: string;
    unit?: string;
    align?: 'left' | 'center';
    /** 標出損失最多的站 */
    highlightWorst?: boolean;
    /** 長條顏色；不給時用主色 */
    color?: string;
    width?: number;
    autoResize?: boolean;
    labelWidth?: number;
    barHeight?: number;
    /** 百分比小數位數 */
    percentDigits?: number;
    valueFormat?: ((value: number) => string) | null;
    emptyText?: string;
    /** 滑過或聚焦一站時顯示提示框（tooltip 插槽不受影響） */
    enableTooltip?: boolean;
    /** 點站選取：單選或複選；選取的站會算「改善到 100%」的直通率 */
    selectable?: 'none' | 'single' | 'multiple';
    /** 選取的站（key，沒給 key 時是位置；可 v-model:selected-keys） */
    selectedKeys?: string[];
}
declare var __VLS_11: {
    tooltipData: YieldFunnelTooltip | null;
    tooltipVisible: true;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_11) => any;
};
declare const __VLS_base: import("vue").DefineComponent<YieldFunnelProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selectedKeys": (keys: string[]) => any;
    "step-click": (step: FunnelStep, row: FunnelRow) => any;
    "step-hover": (step: FunnelStep | null, row: FunnelRow | null) => any;
}, string, import("vue").PublicProps, Readonly<YieldFunnelProps> & Readonly<{
    "onUpdate:selectedKeys"?: ((keys: string[]) => any) | undefined;
    "onStep-click"?: ((step: FunnelStep, row: FunnelRow) => any) | undefined;
    "onStep-hover"?: ((step: FunnelStep | null, row: FunnelRow | null) => any) | undefined;
}>, {
    title: string;
    unit: string;
    color: string;
    width: number;
    labelWidth: number;
    align: "left" | "center";
    emptyText: string;
    selectable: "none" | "single" | "multiple";
    selectedKeys: string[];
    autoResize: boolean;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    barHeight: number;
    highlightWorst: boolean;
    percentDigits: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
