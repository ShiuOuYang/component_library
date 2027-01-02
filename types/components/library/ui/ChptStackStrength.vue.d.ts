import { type StackInput, type StackRecord, type StackRejectKind } from '../shared/stackStrength';
type __VLS_Props = {
    /** 評估紀錄（v-model） */
    modelValue?: StackRecord[];
    /** 初始輸入值 */
    initial?: Partial<StackInput> & {
        sku?: string;
    };
    /** 安全係數（有效強度 ÷ 承重至少要達到的倍數） */
    safety?: number;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 記錄評估 */
declare function record(): StackRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    result: import("vue").ComputedRef<import("../core.js").StackResult | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: StackRecord) => any;
    record: (record: StackRecord) => any;
    "update:modelValue": (records: StackRecord[]) => any;
    reject: (kind: StackRejectKind | "noSku") => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: StackRecord) => any) | undefined;
    onRecord?: ((record: StackRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: StackRecord[]) => any) | undefined;
    onReject?: ((kind: StackRejectKind | "noSku") => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    safety: number;
    operator: string;
    initial: Partial<StackInput> & {
        sku?: string;
    };
    modelValue: StackRecord[];
    recentCount: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
