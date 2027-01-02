import { type KaizenCriterion, type KaizenDraft, type KaizenIdea, type KaizenRejectKind, type KaizenTier } from '../shared/kaizenIdea';
type __VLS_Props = {
    /** 提案清單（v-model） */
    modelValue: KaizenIdea[];
    /** 評分表；不給時用效益 10、創意 5、水平展開 5 */
    criteria?: KaizenCriterion[];
    /** 獎勵等級 */
    tiers?: KaizenTier[];
    /** 區域選項；有給時提案可選區域 */
    areas?: string[];
    /** 提案人 */
    proposer?: string;
    /** 可以審核（評分、實施、結案、不採用） */
    canReview?: boolean;
    /** 審核人，記在流轉紀錄上 */
    reviewer?: string;
    /** 問題加做法至少幾個字 */
    minLength?: number;
    /** 金額前綴 */
    currency?: string;
    title?: string;
    disabled?: boolean;
};
/** 提案；可由程式帶入欄位 */
declare function submit(values?: Partial<KaizenDraft>): KaizenIdea | null;
/** 評分核准；scores 不給時用畫面上的分數 */
declare function approve(id: string, scores?: Record<string, number>, note?: string): KaizenIdea | null;
/** 不採用 */
declare function decline(id: string, note?: string): KaizenIdea | null;
/** 完成實施；可填實際每年節省 */
declare function implement(id: string, saving?: number | null, note?: string): KaizenIdea | null;
/** 結案 */
declare function close(id: string, note?: string): KaizenIdea | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    submit: typeof submit;
    approve: typeof approve;
    decline: typeof decline;
    implement: typeof implement;
    close: typeof close;
    summary: import("vue").ComputedRef<import("../core.js").KaizenSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (idea: KaizenIdea) => any;
    submit: (idea: KaizenIdea) => any;
    approve: (idea: KaizenIdea) => any;
    implement: (idea: KaizenIdea) => any;
    decline: (idea: KaizenIdea) => any;
    "update:modelValue": (ideas: KaizenIdea[]) => any;
    reject: (kind: KaizenRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClose?: ((idea: KaizenIdea) => any) | undefined;
    onSubmit?: ((idea: KaizenIdea) => any) | undefined;
    onApprove?: ((idea: KaizenIdea) => any) | undefined;
    onImplement?: ((idea: KaizenIdea) => any) | undefined;
    onDecline?: ((idea: KaizenIdea) => any) | undefined;
    "onUpdate:modelValue"?: ((ideas: KaizenIdea[]) => any) | undefined;
    onReject?: ((kind: KaizenRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    minLength: number;
    currency: string;
    areas: string[];
    criteria: KaizenCriterion[];
    tiers: KaizenTier[];
    proposer: string;
    canReview: boolean;
    reviewer: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
