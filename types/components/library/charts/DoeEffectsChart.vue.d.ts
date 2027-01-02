import { type DoeEffect } from './utils/doe';
/**
 * DoeEffectsChart —— 實驗設計（2^k 因子實驗）效果圖
 *
 * 三種圖：標準化效果柏拉圖（哪些因子與交互作用顯著，虛線是 t 臨界值）、主效果圖（每個因子低 / 高水準的平均）、
 * 交互作用圖（兩條線不平行就是有交互作用）。有重複實驗時用組內變異判斷顯著，沒有重複時用 Lenth 法。
 */
export interface DoeEffectsChartProps {
    /** 每一列一次實驗（runs） */
    data: Record<string, any>[];
    /** 因子欄位（2～6 個；每個剛好兩個水準） */
    factors: string[];
    /** 反應值欄位 */
    response: string;
    /** 因子顯示名稱 */
    factorLabels?: Record<string, string>;
    /** 指定各因子的 [低, 高] 水準（不給時用出現的兩個值，數字由小到大） */
    levels?: Record<string, [unknown, unknown]>;
    /** 分析到幾階交互作用（2 或 3） */
    maxOrder?: number;
    /** 顯示哪張圖（v-model:view） */
    view?: 'pareto' | 'main' | 'interaction';
    width?: number;
    /** 主效果圖高度（柏拉圖與交互作用圖依項目數自動決定） */
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((v: number) => string) | null;
    /** 選取的項目（'A'、'AB'…，v-model:selected）；三張圖同步強調 */
    selected?: string | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
export interface DoeTooltip {
    effect: DoeEffect;
    /** 主效果：低、高水準平均；交互作用：四種組合的平均 */
    means: string[];
}
declare var __VLS_1: {
    tooltipData: DoeTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<DoeEffectsChartProps, {
    /** 分析結果（效果、t 值、顯著性、方法） */
    analysis: () => import("./index.js").DoeAnalysis;
    /** 指定項目的效果（'A'、'AB'…）；沒有時為 null */
    effect: (key: string) => DoeEffect | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (key: string | null) => any;
    "update:view": (view: "main" | "pareto" | "interaction") => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "term-hover": (effect: DoeEffect | null) => any;
    "term-click": (effect: DoeEffect) => any;
}, string, import("vue").PublicProps, Readonly<DoeEffectsChartProps> & Readonly<{
    "onUpdate:selected"?: ((key: string | null) => any) | undefined;
    "onUpdate:view"?: ((view: "main" | "pareto" | "interaction") => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onTerm-hover"?: ((effect: DoeEffect | null) => any) | undefined;
    "onTerm-click"?: ((effect: DoeEffect) => any) | undefined;
}>, {
    title: string;
    view: "pareto" | "main" | "interaction";
    unit: string;
    selected: string | null;
    width: number;
    height: number;
    emptyText: string;
    levels: Record<string, [unknown, unknown]>;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((v: number) => string) | null;
    enableTooltip: boolean;
    factorLabels: Record<string, string>;
    maxOrder: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
