import { type QbError, type QbField, type QbGroup } from '../shared/queryBuilder';
export interface ChptQueryBuilderProps {
    /** 可用的欄位 */
    fields: QbField[];
    /** 條件（v-model）；不給時從一個空的 AND 群組開始 */
    modelValue?: QbGroup | null;
    /** 最多幾層群組（根 = 1） */
    maxDepth?: number;
    /** 允許整組取反（NOT） */
    allowNot?: boolean;
    /** 顯示可讀的條件文字 */
    showText?: boolean;
    /** 一直顯示錯誤（不然要等呼叫 validate()） */
    showErrors?: boolean;
    readonly?: boolean;
    title?: string;
}
/** 驗證並顯示錯誤；回傳是否全部正確 */
declare function validate(): boolean;
declare const __VLS_export: import("vue").DefineComponent<ChptQueryBuilderProps, {
    validate: typeof validate;
    /** 目前的錯誤（節點 id → 原因） */
    errors: import("vue").ComputedRef<Map<string, QbError>>;
    /** 可讀的條件文字 */
    text: import("vue").ComputedRef<string>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (query: QbGroup) => any;
}, string, import("vue").PublicProps, Readonly<ChptQueryBuilderProps> & Readonly<{
    "onUpdate:modelValue"?: ((query: QbGroup) => any) | undefined;
}>, {
    title: string;
    modelValue: QbGroup | null;
    readonly: boolean;
    showText: boolean;
    maxDepth: number;
    allowNot: boolean;
    showErrors: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
