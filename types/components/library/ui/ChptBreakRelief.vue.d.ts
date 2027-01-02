import { type BrBreak, type BrEntry, type BrPerson, type BrRejectKind, type BrStation } from '../shared/breakRelief';
type __VLS_Props = {
    /** 休息紀錄（v-model） */
    modelValue: BrEntry[];
    /** 站別 */
    stations: BrStation[];
    /** 人員：有 station 的是作業員，沒有的是頂班員 */
    people: BrPerson[];
    /** 休息分鐘數 */
    breakMinutes?: number;
    /** 這一班開始時間；之前的紀錄不算；不給時用今天 0 點 */
    shiftStart?: number;
    /** 操作人 */
    operator?: string;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 送去休息；不指定頂班員時用第一位可用的 */
declare function sendBreak(code: string, reliever?: string): BrEntry | null;
/** 回崗 */
declare function back(code: string): BrEntry | null;
/** 刷證：上班中就送去休息，休息中就回崗 */
declare function scan(code: string): BrEntry | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    sendBreak: typeof sendBreak;
    back: typeof back;
    onBreak: import("vue").ComputedRef<BrBreak[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    overdue: (person: string) => any;
    back: (entry: BrEntry) => any;
    "update:modelValue": (log: BrEntry[]) => any;
    reject: (kind: BrRejectKind, code: string) => any;
    break: (entry: BrEntry) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onOverdue?: ((person: string) => any) | undefined;
    onBack?: ((entry: BrEntry) => any) | undefined;
    "onUpdate:modelValue"?: ((log: BrEntry[]) => any) | undefined;
    onReject?: ((kind: BrRejectKind, code: string) => any) | undefined;
    onBreak?: ((entry: BrEntry) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    breakMinutes: number;
    shiftStart: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
