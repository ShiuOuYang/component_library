import { type Meter, type MeterReadingEntry, type MeterRejectKind } from '../shared/meterReading';
type __VLS_Props = {
    /** 這一輪的抄表紀錄（v-model） */
    modelValue: MeterReadingEntry[];
    /** 要抄的錶（含上次讀數） */
    meters: Meter[];
    /** 抄表人 */
    operator?: string;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃描錶頭標籤 */
declare function scan(raw: string): Meter | null;
/** 記錄目前這個錶的讀數；用量偏高時要有原因 */
declare function submit(value?: number, note?: string): MeterReadingEntry | null;
/** 取消目前這個錶 */
declare function cancel(): void;
/** 撤銷最後一筆 */
declare function undo(): MeterReadingEntry | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    submit: typeof submit;
    cancel: typeof cancel;
    undo: typeof undo;
    progress: import("vue").ComputedRef<import("../core.js").MeterProgress>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    undo: (entry: MeterReadingEntry) => any;
    "update:modelValue": (readings: MeterReadingEntry[]) => any;
    read: (entry: MeterReadingEntry) => any;
    complete: (readings: MeterReadingEntry[]) => any;
    reject: (kind: MeterRejectKind, code: string) => any;
    "high-usage": (entry: MeterReadingEntry) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onUndo?: ((entry: MeterReadingEntry) => any) | undefined;
    "onUpdate:modelValue"?: ((readings: MeterReadingEntry[]) => any) | undefined;
    onRead?: ((entry: MeterReadingEntry) => any) | undefined;
    onComplete?: ((readings: MeterReadingEntry[]) => any) | undefined;
    onReject?: ((kind: MeterRejectKind, code: string) => any) | undefined;
    "onHigh-usage"?: ((entry: MeterReadingEntry) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
