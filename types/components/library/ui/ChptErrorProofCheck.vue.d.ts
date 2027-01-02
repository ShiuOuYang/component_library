import { type ErrorProofDevice, type ErrorProofDeviceState, type ErrorProofRecord, type ErrorProofSample } from '../shared/errorProof';
type __VLS_Props = {
    /** 驗證紀錄（v-model）；可以只放本班的 */
    modelValue: ErrorProofRecord[];
    /** 要驗證的防呆裝置 */
    devices: ErrorProofDevice[];
    /** 本班開始時間（epoch 毫秒）；之前的紀錄不算。預設今天 0 點 */
    since?: number;
    /** 標題，例如站別 */
    title?: string;
    /** 目前作業員（記在紀錄裡） */
    operator?: string;
    sound?: boolean;
    disabled?: boolean;
};
/** 記錄一次樣品測試；correct 為裝置判定正確（OK 通過、NG 擋下） */
declare function record(deviceId: string, sample: ErrorProofSample, correct: boolean): ErrorProofRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    states: import("vue").ComputedRef<Record<string, ErrorProofDeviceState>>;
    summary: import("vue").ComputedRef<import("../core.js").ErrorProofSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (device: ErrorProofDevice, record: ErrorProofRecord) => any;
    record: (record: ErrorProofRecord, state: ErrorProofDeviceState) => any;
    ready: () => any;
    "update:modelValue": (records: ErrorProofRecord[]) => any;
    verified: (device: ErrorProofDevice) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((device: ErrorProofDevice, record: ErrorProofRecord) => any) | undefined;
    onRecord?: ((record: ErrorProofRecord, state: ErrorProofDeviceState) => any) | undefined;
    onReady?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((records: ErrorProofRecord[]) => any) | undefined;
    onVerified?: ((device: ErrorProofDevice) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    sound: boolean;
    since: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
