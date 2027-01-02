import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptAutocomplete（CHPT 主題） - 自動完成輸入框
 *
 * 可以自由輸入的文字框，打字時在下方列出建議（料號、客戶名稱、最近搜尋…）。
 * 值就是文字本身：選建議只是幫忙填字，不選也可以。
 * 只能從清單裡選時請用 ChptSelect。
 *
 * 建議來源二擇一：
 *   - options：固定清單，元件依輸入文字過濾（預設不分大小寫的「包含」）
 *   - fetchSuggestions(query)：自己查（可 async），元件負責 debounce 與丟棄過期結果
 *
 * 無障礙照 WAI-ARIA combobox（list autocomplete）：
 *   - 焦點一直留在輸入框，清單裡的「目前項目」以 aria-activedescendant 表示
 *   - ↓ / ↑ 在建議間移動（頭尾循環），Enter 選取，Escape 關閉（清單已關時清空）
 *   - Alt+↓ 只打開清單不移動；建議數量以 live region 報讀
 */
export type AutocompleteSuggestion = string | {
    value: string;
    label?: string;
    description?: string;
    disabled?: boolean;
    [key: string]: any;
};
interface NormalizedSuggestion {
    value: string;
    label: string;
    description?: string;
    disabled?: boolean;
    raw: AutocompleteSuggestion;
}
interface ChptAutocompleteProps {
    /** v-model 值（輸入框文字） */
    modelValue?: string;
    /** 固定建議清單 */
    options?: AutocompleteSuggestion[];
    /** 自訂查詢（回傳建議或 Promise）；設定後 options 不再使用 */
    fetchSuggestions?: (query: string) => AutocompleteSuggestion[] | Promise<AutocompleteSuggestion[]>;
    /** 自訂過濾（只作用在 options） */
    filter?: (item: {
        value: string;
        label: string;
    }, query: string) => boolean;
    /** fetchSuggestions 的 debounce（ms） */
    debounce?: number;
    /** 聚焦時就列出建議（輸入框是空的也列） */
    openOnFocus?: boolean;
    /** 最多列幾筆 */
    maxItems?: number;
    /** 自動把第一筆設為目前項目（Enter 直接選它） */
    autoHighlight?: boolean;
    label?: string;
    placeholder?: string;
    prefixIcon?: string;
    size?: ComponentSize;
    disabled?: boolean;
    clearable?: boolean;
    fullWidth?: boolean;
    errorText?: string;
    emptyText?: string;
    loadingText?: string;
}
declare function closeList(): void;
declare var __VLS_13: {
    item: NormalizedSuggestion;
    query: string;
};
type __VLS_Slots = {} & {
    option?: (props: typeof __VLS_13) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptAutocompleteProps, {
    focus: () => void | undefined;
    close: typeof closeList;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: (event: FocusEvent) => any;
    focus: (event: FocusEvent) => any;
    select: (item: AutocompleteSuggestion) => any;
    "update:modelValue": (value: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptAutocompleteProps> & Readonly<{
    onBlur?: ((event: FocusEvent) => any) | undefined;
    onFocus?: ((event: FocusEvent) => any) | undefined;
    onSelect?: ((item: AutocompleteSuggestion) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    filter: (item: {
        value: string;
        label: string;
    }, query: string) => boolean;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: string;
    placeholder: string;
    clearable: boolean;
    options: AutocompleteSuggestion[];
    errorText: string;
    prefixIcon: string;
    emptyText: string;
    loadingText: string;
    fetchSuggestions: (query: string) => AutocompleteSuggestion[] | Promise<AutocompleteSuggestion[]>;
    debounce: number;
    openOnFocus: boolean;
    maxItems: number;
    autoHighlight: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
