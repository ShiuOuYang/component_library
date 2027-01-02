import { type AirLeak, type AirLeakRejectKind, type AirLeakSettings } from '../shared/airLeak';
type __VLS_Props = {
    /** 洩漏清單（v-model） */
    modelValue?: AirLeak[];
    /** 初始設定（壓力、比功率、時數、電價、流量係數） */
    settings?: Partial<AirLeakSettings>;
    /** 金額前綴符號 */
    currency?: string;
    /** 吊牌編號前綴 */
    tagPrefix?: string;
    operator?: string;
    title?: string;
    disabled?: boolean;
};
/** 登記洩漏；不帶參數時用表單欄位 */
declare function add(input?: {
    location: string;
    diameter: number;
    pressure?: number;
}): AirLeak | null;
/** 標記修復 */
declare function fix(tag: string): AirLeak | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    add: typeof add;
    fix: typeof fix;
    totals: import("vue").ComputedRef<import("../core.js").AirLeakTotals>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    add: (leak: AirLeak) => any;
    "update:modelValue": (leaks: AirLeak[]) => any;
    reject: (kind: AirLeakRejectKind) => any;
    fix: (leak: AirLeak) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAdd?: ((leak: AirLeak) => any) | undefined;
    "onUpdate:modelValue"?: ((leaks: AirLeak[]) => any) | undefined;
    onReject?: ((kind: AirLeakRejectKind) => any) | undefined;
    onFix?: ((leak: AirLeak) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: AirLeak[];
    settings: Partial<AirLeakSettings>;
    currency: string;
    tagPrefix: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
