import { type NoiseRecord, type NoiseRejectKind, type NoiseSegment } from '../shared/noiseDose';
type __VLS_Props = {
    /** 量測紀錄（v-model） */
    modelValue: NoiseRecord[];
    /** 人員（v-model:worker） */
    worker?: string;
    /** 八小時容許音壓級 */
    criterion?: number;
    /** 交換率（dB） */
    exchange?: number;
    /** 低於這個音壓級不列入劑量 */
    cutoff?: number;
    /** 任何時間不得超過的音壓級 */
    ceiling?: number;
    /** 行動值（劑量比例） */
    actionDose?: number;
    /** 記錄人 */
    operator?: string;
    /** 顯示最近幾筆紀錄 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 加一段暴露；不給時用輸入列的值 */
declare function addSegment(seg?: Partial<NoiseSegment>): NoiseSegment | null;
/** 移除一段 */
declare function removeSegment(index: number): void;
/** 清掉目前的段落 */
declare function clear(): void;
/** 記錄這位人員這一班的劑量 */
declare function record(): NoiseRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    addSegment: typeof addSegment;
    removeSegment: typeof removeSegment;
    clear: typeof clear;
    record: typeof record;
    result: import("vue").ComputedRef<import("../core.js").NoiseResult>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    over: (record: NoiseRecord) => any;
    record: (record: NoiseRecord) => any;
    "update:modelValue": (records: NoiseRecord[]) => any;
    reject: (kind: NoiseRejectKind) => any;
    "update:worker": (worker: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onOver?: ((record: NoiseRecord) => any) | undefined;
    onRecord?: ((record: NoiseRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: NoiseRecord[]) => any) | undefined;
    onReject?: ((kind: NoiseRejectKind) => any) | undefined;
    "onUpdate:worker"?: ((worker: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    recentCount: number;
    worker: string;
    ceiling: number;
    criterion: number;
    exchange: number;
    cutoff: number;
    actionDose: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
