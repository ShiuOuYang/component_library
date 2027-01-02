import { type PressureInspection, type PressureItem, type PressureRejectKind, type PressureResult, type PressureState } from '../shared/pressureVessel';
type __VLS_Props = {
    /** 設備清單（v-model） */
    modelValue?: PressureItem[];
    /** 檢查紀錄（v-model:records） */
    records?: PressureInspection[];
    /** 幾天內到期算即將到期 */
    soonDays?: number;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 登錄檢查結果；有條件合格與不合格需填說明 */
declare function inspect(id: string, res?: PressureResult, text?: string): PressureInspection | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    inspect: typeof inspect;
    counts: import("vue").ComputedRef<Record<PressureState, number>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: PressureInspection, item: PressureItem) => any;
    "update:modelValue": (items: PressureItem[]) => any;
    reject: (kind: PressureRejectKind) => any;
    "update:records": (records: PressureInspection[]) => any;
    inspect: (record: PressureInspection, item: PressureItem) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: PressureInspection, item: PressureItem) => any) | undefined;
    "onUpdate:modelValue"?: ((items: PressureItem[]) => any) | undefined;
    onReject?: ((kind: PressureRejectKind) => any) | undefined;
    "onUpdate:records"?: ((records: PressureInspection[]) => any) | undefined;
    onInspect?: ((record: PressureInspection, item: PressureItem) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    records: PressureInspection[];
    operator: string;
    modelValue: PressureItem[];
    recentCount: number;
    soonDays: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
