import { type AuthorizeContext } from './ChptAuthorize.vue';
import type { Operator } from '../shared/useOperator';
import { type FirstArticleRecord } from '../shared/firstArticle';
type __VLS_Props = {
    /** 首件紀錄（v-model） */
    modelValue: FirstArticleRecord[];
    /** 放行對象，例如工單號或「線別-班別」 */
    orderKey: string;
    /** 送檢前要勾的自主檢查項目 */
    checks?: string[];
    /** 退回原因 */
    rejectReasons?: string[];
    /** 品保刷卡驗證；沒給時直接按核准／退回，判定人記為 inspector */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 顯示自主檢查與送檢（線邊端） */
    submitter?: boolean;
    /** 顯示核准／退回按鈕（品保端） */
    judge?: boolean;
    /** 沒有 verify 時的判定人 */
    inspector?: string;
    /** 退回幾次後提示升級處理；0 不提示 */
    escalateAfter?: number;
    /** 標題 */
    title?: string;
    /** 作業員（送檢人） */
    operator?: string;
    /** 顯示紀錄 */
    showHistory?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 送檢 */
declare function submit(note?: string): FirstArticleRecord | null;
/** 核准放行 */
declare function approve(by?: string): FirstArticleRecord | null;
/** 退回 */
declare function reject(reason: string, by?: string, note?: string): FirstArticleRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    submit: typeof submit;
    approve: typeof approve;
    reject: typeof reject;
    state: import("vue").ComputedRef<import("../core.js").FirstArticleState>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    submit: (record: FirstArticleRecord) => any;
    approve: (record: FirstArticleRecord) => any;
    "update:modelValue": (records: FirstArticleRecord[]) => any;
    reject: (record: FirstArticleRecord) => any;
    escalate: (key: string, rejects: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSubmit?: ((record: FirstArticleRecord) => any) | undefined;
    onApprove?: ((record: FirstArticleRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: FirstArticleRecord[]) => any) | undefined;
    onReject?: ((record: FirstArticleRecord) => any) | undefined;
    onEscalate?: ((key: string, rejects: number) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    checks: string[];
    sound: boolean;
    verify: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    rejectReasons: string[];
    submitter: boolean;
    judge: boolean;
    inspector: string;
    escalateAfter: number;
    showHistory: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
