import { type DpReading, type FilterDpRejectKind, type FilterDpStatus, type FilterUnit } from '../shared/filterDp';
type __VLS_Props = {
    /** 濾網清單 */
    filters: FilterUnit[];
    /** 壓差讀值（v-model） */
    modelValue?: DpReading[];
    /** 負載達幾 % 列為注意 */
    watchPct?: number;
    /** 兩次讀值間壓差下降超過量程的幾 % 視為異常下降 */
    dropPct?: number;
    operator?: string;
    title?: string;
    disabled?: boolean;
};
/** 記錄一筆壓差 */
declare function record(id: string, value: number | null): DpReading | null;
/** 更換濾網：以輸入的壓差（未輸入則用初始壓差）作為新起點 */
declare function replace(id: string, value?: number | null): DpReading | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    replace: typeof replace;
    statuses: import("vue").ComputedRef<FilterDpStatus[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    alert: (status: FilterDpStatus) => any;
    record: (reading: DpReading) => any;
    replace: (reading: DpReading) => any;
    "update:modelValue": (readings: DpReading[]) => any;
    reject: (kind: FilterDpRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAlert?: ((status: FilterDpStatus) => any) | undefined;
    onRecord?: ((reading: DpReading) => any) | undefined;
    onReplace?: ((reading: DpReading) => any) | undefined;
    "onUpdate:modelValue"?: ((readings: DpReading[]) => any) | undefined;
    onReject?: ((kind: FilterDpRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: DpReading[];
    watchPct: number;
    dropPct: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
