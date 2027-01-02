import type { Operator } from '../shared/useOperator';
import { type EsdRecord, type EsdStatus, type EsdTestKind } from '../shared/esdCheck';
type __VLS_Props = {
    /** 點檢紀錄（v-model）；可以只放今天的 */
    modelValue: EsdRecord[];
    /** 要測的項目 */
    kinds?: EsdTestKind[];
    /** 通過後有效多久（毫秒） */
    validFor?: number;
    /** 剩下多久算快過期（毫秒） */
    soonMs?: number;
    /** 識別證查人員；回傳 null 為查無此人。沒給時識別證號碼就是工號 */
    lookup?: (badge: string) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 標題，例如管制區名稱 */
    title?: string;
    /** 顯示今天測過的人 */
    showRoster?: boolean;
    /** 結果畫面停留多久回到待刷卡（毫秒）；0 不自動 */
    resetAfter?: number;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 刷識別證 */
declare function scan(raw: string): Promise<EsdStatus | null>;
/** 送出測試結果；可以直接傳入（測試器回報）或用畫面上選的 */
declare function submit(given?: Partial<Record<EsdTestKind, boolean>>): EsdRecord | null;
declare function retry(): void;
declare function cancel(): void;
declare function statusOf(operator: string): EsdStatus;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    submit: typeof submit;
    retry: typeof retry;
    cancel: typeof cancel;
    statusOf: typeof statusOf;
    roster: import("vue").ComputedRef<EsdStatus[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    expired: (status: EsdStatus) => any;
    pass: (record: EsdRecord) => any;
    fail: (record: EsdRecord) => any;
    unknown: (badge: string) => any;
    scan: (operator: Operator, status: EsdStatus) => any;
    "update:modelValue": (records: EsdRecord[]) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onExpired?: ((status: EsdStatus) => any) | undefined;
    onPass?: ((record: EsdRecord) => any) | undefined;
    onFail?: ((record: EsdRecord) => any) | undefined;
    onUnknown?: ((badge: string) => any) | undefined;
    onScan?: ((operator: Operator, status: EsdStatus) => any) | undefined;
    "onUpdate:modelValue"?: ((records: EsdRecord[]) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    manual: boolean;
    lookup: (badge: string) => Operator | null | undefined | Promise<Operator | null | undefined>;
    sound: boolean;
    resetAfter: number;
    listen: boolean;
    kinds: EsdTestKind[];
    validFor: number;
    soonMs: number;
    showRoster: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
