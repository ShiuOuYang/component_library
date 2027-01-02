import { type LeakReadings, type LeakRecord, type LeakRejectKind } from '../shared/leakTest';
type __VLS_Props = {
    /** 測試紀錄（v-model） */
    modelValue?: LeakRecord[];
    /** 測試容積 mL */
    volume?: number;
    /** 測試時間（秒） */
    seconds?: number;
    /** 洩漏率上限 sccm */
    limit?: number;
    /** 填充壓力 kPa；起始壓力低於此值 grossPct% 以上判為大漏 */
    fill?: number;
    grossPct?: number;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 記錄測試結果 */
declare function record(): LeakRecord | null;
/** 直接填入壓力讀值（可串接測漏儀） */
declare function setReadings(r: Partial<LeakReadings> & {
    serial?: string;
}): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    setReadings: typeof setReadings;
    result: import("vue").ComputedRef<import("../core.js").LeakResult | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: LeakRecord) => any;
    record: (record: LeakRecord) => any;
    "update:modelValue": (records: LeakRecord[]) => any;
    reject: (kind: LeakRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: LeakRecord) => any) | undefined;
    onRecord?: ((record: LeakRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: LeakRecord[]) => any) | undefined;
    onReject?: ((kind: LeakRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    seconds: number;
    operator: string;
    fill: number;
    modelValue: LeakRecord[];
    limit: number;
    volume: number;
    recentCount: number;
    grossPct: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
