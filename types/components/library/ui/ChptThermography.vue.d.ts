import { type ThermoFinding, type ThermoPoint, type ThermoRefKind, type ThermoRejectKind } from '../shared/thermography';
type __VLS_Props = {
    /** 巡檢點 */
    points: ThermoPoint[];
    /** 發現紀錄（v-model） */
    modelValue?: ThermoFinding[];
    /** 1～4 級的修復期限（天） */
    dueDays?: Record<1 | 2 | 3 | 4, number>;
    /** 負載低於幾 % 提示換算不可靠 */
    lowLoad?: number;
    operator?: string;
    title?: string;
    disabled?: boolean;
};
declare function select(id: string): void;
/** 記錄目前讀值 */
declare function record(): ThermoFinding | null;
/** 標記發現已修復 */
declare function resolve(id: string): ThermoFinding | null;
/** 直接設定讀值（測試或與熱像儀串接用） */
declare function setReading(r: {
    hot?: number | null;
    ref?: number | null;
    refKind?: ThermoRefKind;
    load?: number | null;
    note?: string;
}): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    resolve: typeof resolve;
    select: typeof select;
    setReading: typeof setReading;
    evaluation: import("vue").ComputedRef<import("../core.js").ThermoEvaluation | null>;
    open: import("vue").ComputedRef<ThermoFinding[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    record: (finding: ThermoFinding) => any;
    "update:modelValue": (findings: ThermoFinding[]) => any;
    reject: (kind: ThermoRejectKind) => any;
    resolve: (finding: ThermoFinding) => any;
    critical: (finding: ThermoFinding) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRecord?: ((finding: ThermoFinding) => any) | undefined;
    "onUpdate:modelValue"?: ((findings: ThermoFinding[]) => any) | undefined;
    onReject?: ((kind: ThermoRejectKind) => any) | undefined;
    onResolve?: ((finding: ThermoFinding) => any) | undefined;
    onCritical?: ((finding: ThermoFinding) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: ThermoFinding[];
    dueDays: Record<1 | 2 | 3 | 4, number>;
    lowLoad: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
