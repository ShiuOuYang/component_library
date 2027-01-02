import { type LadderCheck, type LadderIssue, type LadderLimits, type LadderRejectKind } from '../shared/ladderSetup';
type __VLS_Props = {
    /** 點檢紀錄（v-model） */
    modelValue?: LadderCheck[];
    /** 角度與梯頂高出量標準 */
    limits?: Partial<LadderLimits>;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 記錄本次點檢 */
declare function record(): LadderCheck | null;
/** 直接填入量測值（例如雷射測距） */
declare function setMeasure(m: {
    length?: number | null;
    base?: number | null;
    landing?: number | null;
}): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    setMeasure: typeof setMeasure;
    issues: import("vue").ComputedRef<LadderIssue[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    record: (check: LadderCheck) => any;
    "update:modelValue": (checks: LadderCheck[]) => any;
    reject: (kind: LadderRejectKind) => any;
    unsafe: (check: LadderCheck) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRecord?: ((check: LadderCheck) => any) | undefined;
    "onUpdate:modelValue"?: ((checks: LadderCheck[]) => any) | undefined;
    onReject?: ((kind: LadderRejectKind) => any) | undefined;
    onUnsafe?: ((check: LadderCheck) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: LadderCheck[];
    recentCount: number;
    limits: Partial<LadderLimits>;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
