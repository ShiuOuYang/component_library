import type { ComponentSize } from '../shared/types/ui.types';
import type { SelectOption } from '../shared/types/ui.types';
/**
 * ChptFilter（CHPT 主題） - 過濾選擇元件
 *
 * 整合原 FilterSelect / FilterDropdown / TagFilterDropdown，以 type 切換：
 * - type="select"：單選下拉（原始 select）
 * - type="dropdown"：多選下拉（checkbox 面板 + 全選）；↓ 打開並移到第一項，↑ ↓ 換項、空白鍵勾選、Esc 收起
 * - type="tag"：帶搜尋的緊湊多選標籤面板
 *
 * 注意：modelValue 型別因 type 而異
 * - select → String | Number
 * - dropdown / tag → Array
 */
type ChptFilterType = 'select' | 'dropdown' | 'tag';
type ChptFilterValue = SelectOption['value'] | SelectOption['value'][];
interface ChptFilterProps {
    /** 過濾型態 */
    type?: ChptFilterType;
    /** v-model 值 */
    modelValue?: ChptFilterValue;
    /** 標籤；螢幕閱讀器也用它念出這是哪一個篩選 */
    label?: string;
    /** 選項（primitive 或 { label, value }） */
    options?: SelectOption[] | Array<string | number>;
    /** 沒選時顯示的字（預設「全部」）；tag 是搜尋框的提示（預設「搜尋」） */
    placeholder?: string;
    /** all 選項的值（select 用） */
    allValue?: string | number;
    /** 是否顯示 all 選項 */
    showAllOption?: boolean;
    /** 是否禁用 */
    disabled?: boolean;
    /** 尺寸（select、dropdown 用） */
    size?: ComponentSize | 'xs' | 'sm' | 'md' | 'lg';
    /** 是否全寬（select 用；dropdown 本來就撐滿） */
    fullWidth?: boolean;
    /** 選項是別種形狀的物件時，值與名稱的鍵 */
    valueKey?: string;
    labelKey?: string;
    /** 附加在下拉框上的 class（select 用） */
    selectClass?: string;
    /** 附加在標籤上的 class */
    labelClass?: string;
    /**
     * tag 模式：是否顯示「清空」按鈕。
     * 對應 legacy TagFilterDropdown 的 isUnselectAll（該元件預設不顯示）。
     */
    showClearAll?: boolean;
}
declare var __VLS_1: {
    option: string | number | SelectOption<string | number>;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptFilterProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: ChptFilterValue) => any;
}, string, import("vue").PublicProps, Readonly<ChptFilterProps> & Readonly<{
    "onUpdate:modelValue"?: ((value: ChptFilterValue) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    size: ComponentSize | "xs" | "sm" | "md" | "lg";
    type: ChptFilterType;
    fullWidth: boolean;
    modelValue: ChptFilterValue;
    placeholder: string;
    options: SelectOption[] | Array<string | number>;
    valueKey: string;
    labelKey: string;
    labelClass: string;
    selectClass: string;
    allValue: string | number;
    showAllOption: boolean;
    showClearAll: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
