import { type PermitDraft, type PermitRejectKind, type PermitState, type PermitTemplate, type WorkPermit } from '../shared/workPermit';
type __VLS_Props = {
    /** 許可清單（v-model） */
    modelValue: WorkPermit[];
    /** 許可種類 */
    templates: PermitTemplate[];
    /** 地點選項 */
    locations: string[];
    /** 申請人 */
    applicant?: string;
    /** 到期前幾分鐘標示快到期 */
    warnMinutes?: number;
    /** 清單顯示最近幾張已關閉的許可 */
    closedCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 開立許可；可由程式帶入欄位（type 為許可種類 id） */
declare function issue(values?: Partial<PermitDraft>): WorkPermit | null;
/** 關閉許可（完工、收工） */
declare function close(id: string, note?: string): WorkPermit | null;
declare function tick(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    issue: typeof issue;
    close: typeof close;
    tick: typeof tick;
    counts: import("vue").ComputedRef<Record<PermitState, number>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (permit: WorkPermit) => any;
    "update:modelValue": (permits: WorkPermit[]) => any;
    reject: (kind: PermitRejectKind) => any;
    issue: (permit: WorkPermit) => any;
    expire: (permit: WorkPermit) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClose?: ((permit: WorkPermit) => any) | undefined;
    "onUpdate:modelValue"?: ((permits: WorkPermit[]) => any) | undefined;
    onReject?: ((kind: PermitRejectKind) => any) | undefined;
    onIssue?: ((permit: WorkPermit) => any) | undefined;
    onExpire?: ((permit: WorkPermit) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    warnMinutes: number;
    applicant: string;
    closedCount: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
