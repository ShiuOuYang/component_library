import { type WindLimits, type WindReading, type WindRejectKind, type WindStatus } from '../shared/windStop';
type __VLS_Props = {
    /** 風速讀值（v-model） */
    modelValue?: WindReading[];
    /** 覆寫管制值 */
    limits?: Partial<WindLimits>;
    /** 記錄人員 */
    operator?: string;
    recentCount?: number;
    /** 重新判斷狀態的間隔（毫秒） */
    tick?: number;
    title?: string;
    disabled?: boolean;
};
/** 新增讀值；不帶參數時用表單欄位 */
declare function add(v?: number | null, g?: number | null): WindReading | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    add: typeof add;
    status: import("vue").ComputedRef<WindStatus>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    stop: (status: WindStatus) => any;
    add: (reading: WindReading) => any;
    "update:modelValue": (readings: WindReading[]) => any;
    reject: (kind: WindRejectKind) => any;
    resume: (status: WindStatus) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onStop?: ((status: WindStatus) => any) | undefined;
    onAdd?: ((reading: WindReading) => any) | undefined;
    "onUpdate:modelValue"?: ((readings: WindReading[]) => any) | undefined;
    onReject?: ((kind: WindRejectKind) => any) | undefined;
    onResume?: ((status: WindStatus) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: WindReading[];
    tick: number;
    recentCount: number;
    limits: Partial<WindLimits>;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
