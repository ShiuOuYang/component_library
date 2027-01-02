import { type HeatInput, type HeatLimitRow, type HeatReading, type HeatRejectKind, type HeatWorkload } from '../shared/heatStress';
type __VLS_Props = {
    /** 量測紀錄（v-model） */
    modelValue: HeatReading[];
    /** 區域選項 */
    areas: string[];
    /** 預設工作負荷 */
    workload?: HeatWorkload;
    /** 作息門檻表 */
    limits?: HeatLimitRow[];
    /** 量測人 */
    operator?: string;
    title?: string;
    disabled?: boolean;
};
/** 記錄一筆量測；可由程式帶入欄位（例如接溫度計） */
declare function record(values?: HeatInput & {
    area?: string;
    workload?: HeatWorkload;
}): HeatReading | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    wbgt: import("vue").ComputedRef<number | null>;
    regime: import("vue").ComputedRef<import("../core.js").HeatRegime | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    stop: (reading: HeatReading) => any;
    record: (reading: HeatReading) => any;
    "update:modelValue": (readings: HeatReading[]) => any;
    reject: (kind: HeatRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onStop?: ((reading: HeatReading) => any) | undefined;
    onRecord?: ((reading: HeatReading) => any) | undefined;
    "onUpdate:modelValue"?: ((readings: HeatReading[]) => any) | undefined;
    onReject?: ((kind: HeatRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    limits: HeatLimitRow[];
    workload: HeatWorkload;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
