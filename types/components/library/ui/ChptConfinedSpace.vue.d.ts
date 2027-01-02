import { type CsEntry, type CsPerson, type CsRejectKind, type CsSpace } from '../shared/confinedSpace';
type __VLS_Props = {
    /** 進出、測定與監視人紀錄（v-model） */
    modelValue: CsEntry[];
    /** 局限空間設定 */
    space: CsSpace;
    /** 人員 */
    people: CsPerson[];
    /** 測定到期前幾分鐘提醒 */
    warnMinutes?: number;
    /** 操作人 */
    operator?: string;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 進入 */
declare function enter(code: string): CsEntry | null;
/** 離開 */
declare function exit(code: string): CsEntry | null;
/** 指派或交接監視人；null 表示監視人離開 */
declare function setAttendant(code: string | null): CsEntry | null;
/** 記錄氣體測定；不帶參數時用表單上的數值 */
declare function recordGas(values?: Record<string, number>): CsEntry | null;
/** 刷證：進出模式下在內就離開、不在內就進入；監視人模式下指派監視人 */
declare function scan(code: string): CsEntry | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    enter: typeof enter;
    exit: typeof exit;
    setAttendant: typeof setAttendant;
    recordGas: typeof recordGas;
    inside: import("vue").ComputedRef<{
        person: string;
        since: number;
    }[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    evacuate: (persons: string[]) => any;
    enter: (entry: CsEntry) => any;
    "update:modelValue": (log: CsEntry[]) => any;
    reject: (kind: CsRejectKind, code: string) => any;
    exit: (entry: CsEntry) => any;
    gas: (entry: CsEntry) => any;
    attendant: (entry: CsEntry) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onEvacuate?: ((persons: string[]) => any) | undefined;
    onEnter?: ((entry: CsEntry) => any) | undefined;
    "onUpdate:modelValue"?: ((log: CsEntry[]) => any) | undefined;
    onReject?: ((kind: CsRejectKind, code: string) => any) | undefined;
    onExit?: ((entry: CsEntry) => any) | undefined;
    onGas?: ((entry: CsEntry) => any) | undefined;
    onAttendant?: ((entry: CsEntry) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    warnMinutes: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
