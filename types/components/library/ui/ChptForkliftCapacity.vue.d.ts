import { type FlRecord, type FlRejectKind, type FlTruck } from '../shared/forkliftCapacity';
type __VLS_Props = {
    /** 搬運紀錄（v-model） */
    modelValue?: FlRecord[];
    /** 堆高機與標牌資料 */
    trucks: FlTruck[];
    /** 使用率超過這個比例時提醒接近上限 */
    nearLimit?: number;
    /** 記錄人 */
    operator?: string;
    /** 顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 確認搬運：檢查通過才記錄 */
declare function record(): FlRecord | null;
/** 清空輸入（保留堆高機） */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    reset: typeof reset;
    result: import("vue").ComputedRef<import("../core.js").FlResult | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    record: (record: FlRecord) => any;
    "update:modelValue": (records: FlRecord[]) => any;
    reject: (kind: FlRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRecord?: ((record: FlRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: FlRecord[]) => any) | undefined;
    onReject?: ((kind: FlRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: FlRecord[];
    recentCount: number;
    nearLimit: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
