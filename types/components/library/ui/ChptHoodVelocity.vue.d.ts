import { type HoodRecord, type HoodRejectKind, type HoodStandard, type HoodType } from '../shared/hoodVelocity';
type __VLS_Props = {
    /** 量測紀錄（v-model） */
    modelValue?: HoodRecord[];
    /** 覆寫控制風速 m/s */
    required?: Partial<Record<HoodStandard, Partial<Record<HoodType, number>>>>;
    /** 初始值 */
    initial?: {
        hood?: string;
        type?: HoodType;
        standard?: HoodStandard;
        width?: number;
        height?: number;
        points?: number;
    };
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 填某一點的風速 */
declare function setPoint(i: number, v: number | null): void;
/** 清空各點風速 */
declare function reset(): void;
/** 記錄量測 */
declare function record(): HoodRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    setPoint: typeof setPoint;
    record: typeof record;
    reset: typeof reset;
    stats: import("vue").ComputedRef<import("../core.js").HoodStats | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: HoodRecord) => any;
    record: (record: HoodRecord) => any;
    "update:modelValue": (records: HoodRecord[]) => any;
    reject: (kind: HoodRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: HoodRecord) => any) | undefined;
    onRecord?: ((record: HoodRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: HoodRecord[]) => any) | undefined;
    onReject?: ((kind: HoodRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    initial: {
        hood?: string;
        type?: HoodType;
        standard?: HoodStandard;
        width?: number;
        height?: number;
        points?: number;
    };
    modelValue: HoodRecord[];
    required: Partial<Record<HoodStandard, Partial<Record<HoodType, number>>>>;
    recentCount: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
