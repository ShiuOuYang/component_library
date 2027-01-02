import { type FiveSAuditRecord, type FiveSGrade, type FiveSItem, type FiveSRejectKind } from '../shared/fiveSAudit';
type __VLS_Props = {
    /** 稽核紀錄（v-model） */
    modelValue: FiveSAuditRecord[];
    /** 稽核項目 */
    items: FiveSItem[];
    /** 區域選項 */
    areas: string[];
    /** 目前區域（v-model:area） */
    area?: string;
    /** 每項滿分 */
    maxScore?: number;
    /** 分數小於等於這個值要寫缺失說明；-1 表示都不用 */
    noteBelow?: number;
    /** 等級門檻（百分比） */
    grades?: FiveSGrade[];
    /** 稽核人 */
    auditor?: string;
    /** 顯示最近幾筆稽核 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 給某一項打分 */
declare function setScore(id: string, score: number): void;
/** 寫缺失說明 */
declare function setNote(id: string, note: string): void;
/** 清掉這次的分數與說明 */
declare function reset(): void;
/** 送出稽核 */
declare function submit(): FiveSAuditRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    setScore: typeof setScore;
    setNote: typeof setNote;
    submit: typeof submit;
    reset: typeof reset;
    total: import("vue").ComputedRef<import("../core.js").FiveSScoreSum>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    submit: (audit: FiveSAuditRecord) => any;
    "update:modelValue": (audits: FiveSAuditRecord[]) => any;
    reject: (kind: FiveSRejectKind) => any;
    "update:area": (area: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSubmit?: ((audit: FiveSAuditRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((audits: FiveSAuditRecord[]) => any) | undefined;
    onReject?: ((kind: FiveSRejectKind) => any) | undefined;
    "onUpdate:area"?: ((area: string) => any) | undefined;
}>, {
    disabled: boolean;
    area: string;
    title: string;
    recentCount: number;
    maxScore: number;
    noteBelow: number;
    grades: FiveSGrade[];
    auditor: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
