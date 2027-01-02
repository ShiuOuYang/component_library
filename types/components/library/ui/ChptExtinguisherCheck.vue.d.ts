import { type ExtCheckItem, type ExtRecord, type ExtRejectKind, type ExtState, type ExtType, type ExtUnit } from '../shared/extinguisher';
type __VLS_Props = {
    /** 滅火器清單（v-model） */
    modelValue?: ExtUnit[];
    /** 檢查與保養紀錄（v-model:records） */
    records?: ExtRecord[];
    /** 幾天內到期算即將到期 */
    soonDays?: number;
    /** 各類型水壓測試間隔（年） */
    hydroYears?: Record<ExtType, number>;
    /** 檢查人員，寫入紀錄 by */
    operator?: string;
    title?: string;
    disabled?: boolean;
};
/** 每月檢查；items 未給的項目視為正常，任一項不合格需填說明並停用 */
declare function monthly(id: string, result?: Partial<Record<ExtCheckItem, boolean>>, why?: string): ExtRecord | null;
/** 完成年度保養或水壓測試 */
declare function service(id: string, kind: 'annual' | 'hydro'): ExtRecord | null;
/** 停用的滅火器已更換，恢復使用（視為新品，重新起算） */
declare function replace(id: string): ExtRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    monthly: typeof monthly;
    service: typeof service;
    replace: typeof replace;
    counts: import("vue").ComputedRef<Record<ExtState, number>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: ExtRecord, unit: ExtUnit) => any;
    "update:modelValue": (units: ExtUnit[]) => any;
    reject: (kind: ExtRejectKind) => any;
    check: (record: ExtRecord, unit: ExtUnit) => any;
    "update:records": (records: ExtRecord[]) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: ExtRecord, unit: ExtUnit) => any) | undefined;
    "onUpdate:modelValue"?: ((units: ExtUnit[]) => any) | undefined;
    onReject?: ((kind: ExtRejectKind) => any) | undefined;
    onCheck?: ((record: ExtRecord, unit: ExtUnit) => any) | undefined;
    "onUpdate:records"?: ((records: ExtRecord[]) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    records: ExtRecord[];
    operator: string;
    modelValue: ExtUnit[];
    soonDays: number;
    hydroYears: Record<ExtType, number>;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
