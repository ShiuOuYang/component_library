import { type GbDetector, type GbRecord, type GbRejectKind, type GbState } from '../shared/gasBumpTest';
type __VLS_Props = {
    /** 測試紀錄（v-model） */
    modelValue: GbRecord[];
    /** 偵測器 */
    detectors: GbDetector[];
    /** 允許偏差比例（0.1 = ±10%） */
    tolerance?: number;
    /** 測試有效小時數 */
    intervalHours?: number;
    /** 測試人 */
    operator?: string;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃偵測器序號 */
declare function scan(code: string): GbDetector | null;
/** 判定並記錄；可由程式帶入讀值與警報 */
declare function submit(values?: Record<string, number>, alarmed?: boolean): GbRecord | null;
/** 取消這台的測試 */
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    submit: typeof submit;
    cancel: typeof cancel;
    summary: import("vue").ComputedRef<Record<GbState, number>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: GbRecord) => any;
    "update:modelValue": (records: GbRecord[]) => any;
    test: (record: GbRecord) => any;
    reject: (kind: GbRejectKind, code: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: GbRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: GbRecord[]) => any) | undefined;
    onTest?: ((record: GbRecord) => any) | undefined;
    onReject?: ((kind: GbRejectKind, code: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    tolerance: number;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    intervalHours: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
