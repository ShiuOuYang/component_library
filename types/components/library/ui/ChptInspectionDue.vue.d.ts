import { type InspectionAnchor, type InspectionStatus } from '../shared/inspectionDue';
export type InspectionResult = 'pass' | 'fail';
type __VLS_Props = {
    /** 上次檢驗的時間與當時的累計產量（v-model） */
    modelValue: InspectionAnchor;
    /** 目前的累計產量 */
    qty: number;
    /** 每做幾件檢驗一次；0 不用這條 */
    everyQty?: number;
    /** 每隔幾毫秒檢驗一次；0 不用這條 */
    everyMs?: number;
    /** 到期後再做幾件仍未檢驗算逾期 */
    graceQty?: number;
    /** 到期後再過多久（毫秒）仍未檢驗算逾期 */
    graceMs?: number;
    /** 進度超過這個比例顯示「快到了」 */
    soonRatio?: number;
    /** 名稱（例如「IPQC 巡檢」「首件後抽檢」） */
    label?: string;
    /** 每次抽幾件（顯示在提示裡） */
    sampleSize?: number;
    /** 逾期時每隔多久再響（毫秒）；0 不重複 */
    alarmInterval?: number;
    sound?: boolean;
    disabled?: boolean;
};
declare function inspect(result: InspectionResult): boolean;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    inspect: typeof inspect;
    status: import("vue").ComputedRef<InspectionStatus>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    due: (status: InspectionStatus) => any;
    overdue: (status: InspectionStatus) => any;
    "update:modelValue": (anchor: InspectionAnchor) => any;
    inspect: (result: InspectionResult, status: InspectionStatus) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onDue?: ((status: InspectionStatus) => any) | undefined;
    onOverdue?: ((status: InspectionStatus) => any) | undefined;
    "onUpdate:modelValue"?: ((anchor: InspectionAnchor) => any) | undefined;
    onInspect?: ((result: InspectionResult, status: InspectionStatus) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    sound: boolean;
    everyQty: number;
    everyMs: number;
    graceQty: number;
    graceMs: number;
    soonRatio: number;
    sampleSize: number;
    alarmInterval: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
