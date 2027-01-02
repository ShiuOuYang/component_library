import { type Ear, type HearingFreq, type HearingRejectKind, type HearingTest } from '../shared/hearingShift';
type __VLS_Props = {
    /** 聽力檢查紀錄（v-model） */
    modelValue?: HearingTest[];
    /** 閾值偏移標準 dB（2k/3k/4k 平均升高） */
    stsDb?: number;
    /** 需記錄的聽力損失門檻 dB（目前 2k/3k/4k 平均） */
    recordableDb?: number;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 記錄本次檢查 */
declare function record(): HearingTest | null;
/** 直接填入聽閾（可串接聽力檢查儀） */
declare function setLevels(ear: Ear, values: Partial<Record<HearingFreq, number | null>>, who?: string): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    setLevels: typeof setLevels;
    shift: import("vue").ComputedRef<import("../core.js").HearingShiftResult | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    record: (test: HearingTest) => any;
    "update:modelValue": (tests: HearingTest[]) => any;
    reject: (kind: HearingRejectKind) => any;
    sts: (test: HearingTest) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRecord?: ((test: HearingTest) => any) | undefined;
    "onUpdate:modelValue"?: ((tests: HearingTest[]) => any) | undefined;
    onReject?: ((kind: HearingRejectKind) => any) | undefined;
    onSts?: ((test: HearingTest) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: HearingTest[];
    recentCount: number;
    stsDb: number;
    recordableDb: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
