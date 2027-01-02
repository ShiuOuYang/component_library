import { type SdInput, type SdIssue, type SdRecord, type SdRejectKind } from '../shared/safetyDistance';
type __VLS_Props = {
    /** 確認紀錄（v-model） */
    modelValue?: SdRecord[];
    /** 初始輸入值 */
    initial?: Partial<SdInput> & {
        machine?: string;
        actual?: number;
    };
    /** 停止時間餘裕係數 */
    stopFactor?: number;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 記錄確認結果 */
declare function record(): SdRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    result: import("vue").ComputedRef<import("../core.js").SdResult | null>;
    issues: import("vue").ComputedRef<SdIssue[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: SdRecord) => any;
    record: (record: SdRecord) => any;
    "update:modelValue": (records: SdRecord[]) => any;
    reject: (kind: SdRejectKind | "noMachine" | "noActual") => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: SdRecord) => any) | undefined;
    onRecord?: ((record: SdRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: SdRecord[]) => any) | undefined;
    onReject?: ((kind: SdRejectKind | "noMachine" | "noActual") => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    initial: Partial<SdInput> & {
        machine?: string;
        actual?: number;
    };
    modelValue: SdRecord[];
    recentCount: number;
    stopFactor: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
