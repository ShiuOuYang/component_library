import { type Mention, type MentionOption } from '../shared/mention';
export interface MentionTrigger {
    /** 觸發字元（例如 @、#） */
    char: string;
    /** 固定的候選清單（依輸入過濾） */
    options?: MentionOption[];
    /** 自訂搜尋（可回傳 Promise）；有給時不用 options */
    search?: (query: string) => MentionOption[] | Promise<MentionOption[]>;
    /** 候選清單的名稱（螢幕閱讀器），例如「人員」 */
    label?: string;
    /** 標籤顏色 */
    color?: 'accent' | 'info' | 'success' | 'warning' | 'danger';
}
export interface MentionValue {
    /** 帶標記的字串（同 v-model） */
    value: string;
    /** 純文字 */
    text: string;
    mentions: Mention[];
}
export interface ChptMentionInputProps {
    modelValue?: string;
    triggers?: MentionTrigger[];
    placeholder?: string;
    rows?: number;
    /** 自動長高的上限（行） */
    maxRows?: number;
    /** 字數上限（純文字） */
    maxLength?: number | null;
    /** 查詢字可以有空白（英文全名） */
    allowSpaces?: boolean;
    /** 最多列出幾個候選 */
    limit?: number;
    /** 輸入框名稱（螢幕閱讀器） */
    label?: string;
    disabled?: boolean;
    readonly?: boolean;
}
declare var __VLS_1: {
    option: MentionOption;
    trigger: string | undefined;
    active: boolean;
};
type __VLS_Slots = {} & {
    option?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptMentionInputProps, {
    focus: () => void | undefined;
    /** 清空 */
    clear: () => void;
    /** 在游標處插入觸發字元並開啟候選（例如工具列的「@」按鈕） */
    insertTrigger: (char?: string) => void;
    /** 純文字 */
    text: import("vue").ComputedRef<string>;
    /** 目前的提及 */
    mentions: import("vue").ComputedRef<Mention[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: MentionValue) => any;
    select: (payload: {
        trigger: string;
        option: MentionOption;
    }) => any;
    submit: (value: MentionValue) => any;
    "update:modelValue": (value: string) => any;
    "mention-add": (mentions: Mention[]) => any;
    "mention-remove": (mentions: Mention[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptMentionInputProps> & Readonly<{
    onChange?: ((value: MentionValue) => any) | undefined;
    onSelect?: ((payload: {
        trigger: string;
        option: MentionOption;
    }) => any) | undefined;
    onSubmit?: ((value: MentionValue) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
    "onMention-add"?: ((mentions: Mention[]) => any) | undefined;
    "onMention-remove"?: ((mentions: Mention[]) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    rows: number;
    modelValue: string;
    placeholder: string;
    readonly: boolean;
    maxRows: number;
    limit: number;
    triggers: MentionTrigger[];
    maxLength: number | null;
    allowSpaces: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
