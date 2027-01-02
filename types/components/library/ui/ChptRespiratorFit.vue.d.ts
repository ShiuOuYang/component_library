import { type FitExercise, type FitMask, type FitMaskType, type FitRecord, type FitRejectKind } from '../shared/respiratorFit';
type __VLS_Props = {
    /** 測試紀錄（v-model） */
    modelValue?: FitRecord[];
    /** 面體型號 */
    masks: FitMask[];
    /** 測試動作；不給時用預設 8 個動作 */
    exercises?: FitExercise[];
    /** 各面體類型的通過門檻 */
    passLevels?: Partial<Record<FitMaskType, number>>;
    /** 合格後幾個月要重測 */
    retestMonths?: number;
    /** 測試人員 */
    operator?: string;
    /** 顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 填某個動作的密合係數 */
declare function setFactor(id: string, value: number | null): void;
/** 記錄測試 */
declare function record(): FitRecord | null;
/** 清空密合係數（保留人員與面體） */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    setFactor: typeof setFactor;
    record: typeof record;
    reset: typeof reset;
    overall: import("vue").ComputedRef<number | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: FitRecord) => any;
    record: (record: FitRecord) => any;
    "update:modelValue": (records: FitRecord[]) => any;
    reject: (kind: FitRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: FitRecord) => any) | undefined;
    onRecord?: ((record: FitRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: FitRecord[]) => any) | undefined;
    onReject?: ((kind: FitRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: FitRecord[];
    recentCount: number;
    exercises: FitExercise[];
    passLevels: Partial<Record<FitMaskType, number>>;
    retestMonths: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
