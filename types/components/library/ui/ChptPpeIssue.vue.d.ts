import { type PpeIssueRecord, type PpeItem, type PpePerson, type PpeReason, type PpeRejectKind, type PpeRole } from '../shared/ppeIssue';
type __VLS_Props = {
    /** 發放紀錄（v-model） */
    modelValue: PpeIssueRecord[];
    /** 防護具 */
    items: PpeItem[];
    /** 崗位與應配防護具 */
    roles: PpeRole[];
    /** 人員 */
    people: PpePerson[];
    /** 到期前幾天標示快到期 */
    warnDays?: number;
    /** 發放人 */
    operator?: string;
    /** 顯示最近幾筆發放 */
    recentCount?: number;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 刷員工證 */
declare function scan(code: string): PpePerson | null;
/** 發放一項；可指定尺寸與原因 */
declare function issue(itemId: string, opts?: {
    size?: string;
    reason?: PpeReason;
}): PpeIssueRecord | null;
/** 一次發放所有未領與已到期的項目 */
declare function issueAllDue(): PpeIssueRecord[];
/** 結束這位人員 */
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    issue: typeof issue;
    issueAllDue: typeof issueAllDue;
    cancel: typeof cancel;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (records: PpeIssueRecord[]) => any;
    reject: (kind: PpeRejectKind, code: string) => any;
    issue: (record: PpeIssueRecord) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((records: PpeIssueRecord[]) => any) | undefined;
    onReject?: ((kind: PpeRejectKind, code: string) => any) | undefined;
    onIssue?: ((record: PpeIssueRecord) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    recentCount: number;
    warnDays: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
