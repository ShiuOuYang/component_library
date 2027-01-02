import { type SafetyCrossRejectKind, type SafetyDay, type SafetyLevel } from '../shared/safetyCross';
type __VLS_Props = {
    /** 每日紀錄（v-model），每天一筆 */
    modelValue?: SafetyDay[];
    /** 顯示月份 YYYY-MM（v-model:month）；不給為本月 */
    month?: string;
    /** 開始計算的日期 YYYY-MM-DD（還沒有任何事件時從此起算） */
    since?: string;
    /** 無失能傷害天數目標 */
    goal?: number;
    /** 今天的更新間隔 ms */
    tick?: number;
    title?: string;
    disabled?: boolean;
};
/** 記錄某一天的安全狀態（同一天會覆蓋） */
declare function mark(date: string, lv: SafetyLevel, why?: string): SafetyDay | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    mark: typeof mark;
    lostFree: import("vue").ComputedRef<number | null>;
    recordableFree: import("vue").ComputedRef<number | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    mark: (day: SafetyDay) => any;
    "update:modelValue": (days: SafetyDay[]) => any;
    reject: (kind: SafetyCrossRejectKind) => any;
    "update:month": (month: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onMark?: ((day: SafetyDay) => any) | undefined;
    "onUpdate:modelValue"?: ((days: SafetyDay[]) => any) | undefined;
    onReject?: ((kind: SafetyCrossRejectKind) => any) | undefined;
    "onUpdate:month"?: ((month: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    month: string;
    modelValue: SafetyDay[];
    tick: number;
    since: string;
    goal: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
