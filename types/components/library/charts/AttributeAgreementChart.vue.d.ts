import { type AgreementRate, type AppraiserAgreement } from './utils/attributeAgreement';
/**
 * AttributeAgreementChart —— 屬性一致性分析（目視檢查、良 / 不良判定的量測系統分析）
 *
 * 兩張圖：評估者內（自己前後一致嗎）與評估者 vs 標準（判得對嗎），每位評估者一個點與 95% 信賴區間，虛線是目標；
 * 下方是摘要表（含評估者之間、所有評估者 vs 標準與 Kappa）、誤判明細與零件明細。
 *
 * 互動：滑過一欄顯示該評估者的一致率、Kappa 與誤判次數；點一下（或摘要表的名字）選取該評估者，
 * 兩張圖與表格同步標示，零件明細可只看他有問題的零件。鍵盤 ←→ 切換、Enter 選取、Esc 清除。
 */
/** tooltip slot 的資料 */
export interface AttributeAgreementTooltip {
    /** 滑過的圖：within 評估者內、standard 評估者 vs 標準 */
    panel: string;
    row: AppraiserAgreement;
    /** 這張圖上的一致率 */
    rate: AgreementRate | null;
    /** 誤判總次數（有標準時） */
    misTotal: number;
}
export interface AttributeAgreementChartProps {
    /** 每一列是一次判定 */
    data: Record<string, any>[];
    /** 零件欄位 */
    part?: string;
    /** 評估者欄位 */
    appraiser?: string;
    /** 判定結果欄位 */
    rating?: string;
    /** 標準答案欄位（沒有標準時只分析評估者內與之間） */
    standard?: string;
    /** 類別順序（例如 ['OK', 'NG']） */
    categories?: string[];
    /** 一致率目標（0 ~ 1），低於目標的點以紅色標示 */
    target?: number;
    showDetails?: boolean;
    /** 已選的評估者（v-model:selected） */
    selected?: string | null;
    enableTooltip?: boolean;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    emptyText?: string;
}
declare var __VLS_1: {
    tooltipData: AttributeAgreementTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<AttributeAgreementChartProps, {
    /** 完整的分析結果 */
    analysis: () => import(".").AgreementAnalysis;
    /** 某位評估者的結果；沒有這個人時為 null */
    appraiser: (name: string) => AppraiserAgreement | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (appraiser: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "appraiser-hover": (row: AppraiserAgreement | null) => any;
    "appraiser-click": (row: AppraiserAgreement) => any;
}, string, import("vue").PublicProps, Readonly<AttributeAgreementChartProps> & Readonly<{
    "onUpdate:selected"?: ((appraiser: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onAppraiser-hover"?: ((row: AppraiserAgreement | null) => any) | undefined;
    "onAppraiser-click"?: ((row: AppraiserAgreement) => any) | undefined;
}>, {
    target: number;
    title: string;
    selected: string | null;
    width: number;
    height: number;
    part: string;
    emptyText: string;
    categories: string[];
    showDetails: boolean;
    standard: string;
    autoResize: boolean;
    debounceDelay: number;
    enableTooltip: boolean;
    appraiser: string;
    rating: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
