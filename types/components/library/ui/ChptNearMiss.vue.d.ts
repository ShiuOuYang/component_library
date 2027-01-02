import { type NearMissCategory, type NearMissDraft, type NearMissRejectKind, type NearMissReport, type NearMissSeverity, type NearMissStatus } from '../shared/nearMiss';
type __VLS_Props = {
    /** 回報清單（v-model） */
    modelValue: NearMissReport[];
    /** 地點選項 */
    locations: string[];
    /** 類別選項 */
    categories: NearMissCategory[];
    /** 回報人 */
    reporter?: string;
    /** 可以匿名回報 */
    allowAnonymous?: boolean;
    /** 各嚴重度的改善天數 */
    dueDays?: Record<NearMissSeverity, number>;
    /** 可以結案（主管／安衛人員） */
    canClose?: boolean;
    /** 經過至少幾個字 */
    minLength?: number;
    title?: string;
    disabled?: boolean;
};
/** 送出回報；可傳入要覆寫的欄位 */
declare function submit(values?: Partial<NearMissDraft>): NearMissReport | null;
/** 改變狀態：actioned 要有改善對策（note），closed 要先 actioned */
declare function setStatus(id: string, status: Exclude<NearMissStatus, 'open'>, note?: string): NearMissReport | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    submit: typeof submit;
    setStatus: typeof setStatus;
    summary: import("vue").ComputedRef<import("../core.js").NearMissSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (report: NearMissReport) => any;
    report: (report: NearMissReport) => any;
    action: (report: NearMissReport) => any;
    "update:modelValue": (reports: NearMissReport[]) => any;
    reject: (kind: NearMissRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClose?: ((report: NearMissReport) => any) | undefined;
    onReport?: ((report: NearMissReport) => any) | undefined;
    onAction?: ((report: NearMissReport) => any) | undefined;
    "onUpdate:modelValue"?: ((reports: NearMissReport[]) => any) | undefined;
    onReject?: ((kind: NearMissRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    canClose: boolean;
    minLength: number;
    dueDays: Record<NearMissSeverity, number>;
    reporter: string;
    allowAnonymous: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
