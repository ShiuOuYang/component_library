import { type DoseLimits, type DoseReading, type DoseRejectKind, type DoseStatus } from '../shared/radiationDose';
type __VLS_Props = {
    /** 劑量讀值（v-model） */
    modelValue?: DoseReading[];
    /** 輻射工作人員名單；有值時以下拉選擇 */
    people?: string[];
    /** 限值與調查基準 */
    limits?: Partial<DoseLimits>;
    /** 統計年度；預設今年 */
    year?: number;
    operator?: string;
    title?: string;
    disabled?: boolean;
};
/** 登錄一筆讀值；不帶參數時用表單欄位 */
declare function record(input?: {
    person: string;
    period: string;
    hp10: number;
    hp007?: number;
}): DoseReading | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    totals: import("vue").ComputedRef<import("../core.js").DoseTotals | null>;
    status: import("vue").ComputedRef<DoseStatus>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    alert: (reading: DoseReading, status: DoseStatus) => any;
    record: (reading: DoseReading, status: DoseStatus) => any;
    "update:modelValue": (readings: DoseReading[]) => any;
    reject: (kind: DoseRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAlert?: ((reading: DoseReading, status: DoseStatus) => any) | undefined;
    onRecord?: ((reading: DoseReading, status: DoseStatus) => any) | undefined;
    "onUpdate:modelValue"?: ((readings: DoseReading[]) => any) | undefined;
    onReject?: ((kind: DoseRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: DoseReading[];
    year: number;
    limits: Partial<DoseLimits>;
    people: string[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
