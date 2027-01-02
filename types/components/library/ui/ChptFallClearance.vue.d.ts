import { type FallInput, type FallIssue, type FallRecord, type FallRejectKind } from '../shared/fallClearance';
type __VLS_Props = {
    /** 評估紀錄（v-model） */
    modelValue?: FallRecord[];
    /** 初始輸入值 */
    initial?: Partial<FallInput> & {
        location?: string;
        worker?: string;
        available?: number;
    };
    /** D 環離腳底高度 m */
    dRing?: number;
    /** 背帶伸長 m */
    stretch?: number;
    /** 安全餘裕 m */
    margin?: number;
    /** 緩衝伸長 m；不給時依器材類型 */
    deceleration?: number;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 記錄評估 */
declare function record(): FallRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    result: import("vue").ComputedRef<import("../core.js").FallResult | null>;
    issues: import("vue").ComputedRef<FallIssue[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: FallRecord) => any;
    record: (record: FallRecord) => any;
    "update:modelValue": (records: FallRecord[]) => any;
    reject: (kind: "noLocation" | FallRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: FallRecord) => any) | undefined;
    onRecord?: ((record: FallRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: FallRecord[]) => any) | undefined;
    onReject?: ((kind: "noLocation" | FallRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    deceleration: number;
    stretch: number;
    margin: number;
    operator: string;
    initial: Partial<FallInput> & {
        location?: string;
        worker?: string;
        available?: number;
    };
    modelValue: FallRecord[];
    recentCount: number;
    dRing: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
