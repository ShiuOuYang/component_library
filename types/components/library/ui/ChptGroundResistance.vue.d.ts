import { type GroundPoint, type GroundReadings, type GroundRejectKind, type GroundTest } from '../shared/groundResistance';
type __VLS_Props = {
    /** 接地點清單 */
    points: GroundPoint[];
    /** 量測紀錄（v-model） */
    modelValue?: GroundTest[];
    /** 52% / 72% 讀值容許偏離 62% 讀值的百分比 */
    tolerance?: number;
    /** 定期量測間隔（天） */
    intervalDays?: number;
    /** 到期前幾天標示即將到期 */
    soonDays?: number;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
declare function select(id: string): void;
/** 記錄量測 */
declare function record(): GroundTest | null;
/** 直接設定讀值（測試或與量測儀器串接用） */
declare function setReadings(r: Partial<Record<keyof GroundReadings, number | null>>): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    select: typeof select;
    setReadings: typeof setReadings;
    evaluation: import("vue").ComputedRef<import("../core.js").GroundEvaluation | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (test: GroundTest) => any;
    record: (test: GroundTest) => any;
    "update:modelValue": (tests: GroundTest[]) => any;
    reject: (kind: GroundRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((test: GroundTest) => any) | undefined;
    onRecord?: ((test: GroundTest) => any) | undefined;
    "onUpdate:modelValue"?: ((tests: GroundTest[]) => any) | undefined;
    onReject?: ((kind: GroundRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    tolerance: number;
    operator: string;
    modelValue: GroundTest[];
    recentCount: number;
    soonDays: number;
    intervalDays: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
