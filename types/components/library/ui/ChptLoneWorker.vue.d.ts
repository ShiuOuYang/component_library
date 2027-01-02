import { type LoneRejectKind, type LoneSession } from '../shared/loneWorker';
type __VLS_Props = {
    /** 作業紀錄（v-model） */
    modelValue?: LoneSession[];
    /** 可選的回報間隔（分鐘） */
    intervals?: number[];
    /** 逾時後的寬限分鐘數 */
    graceMinutes?: number;
    operator?: string;
    /** 倒數更新間隔 ms */
    tick?: number;
    historyCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 開始一段單獨作業 */
declare function start(input?: {
    name: string;
    location: string;
    interval?: number;
}): LoneSession | null;
/** 報平安：重新開始倒數 */
declare function checkIn(id: string): LoneSession | null;
/** 主動求救 */
declare function panic(id: string): LoneSession | null;
/** 結束作業 */
declare function end(id: string): LoneSession | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    start: typeof start;
    checkIn: typeof checkIn;
    panic: typeof panic;
    end: typeof end;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    overdue: (session: LoneSession) => any;
    start: (session: LoneSession) => any;
    end: (session: LoneSession) => any;
    "update:modelValue": (sessions: LoneSession[]) => any;
    reject: (kind: LoneRejectKind) => any;
    panic: (session: LoneSession) => any;
    "check-in": (session: LoneSession) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onOverdue?: ((session: LoneSession) => any) | undefined;
    onStart?: ((session: LoneSession) => any) | undefined;
    onEnd?: ((session: LoneSession) => any) | undefined;
    "onUpdate:modelValue"?: ((sessions: LoneSession[]) => any) | undefined;
    onReject?: ((kind: LoneRejectKind) => any) | undefined;
    onPanic?: ((session: LoneSession) => any) | undefined;
    "onCheck-in"?: ((session: LoneSession) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: LoneSession[];
    tick: number;
    intervals: number[];
    graceMinutes: number;
    historyCount: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
