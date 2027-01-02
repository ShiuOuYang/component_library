/**
 * ChptCheckCard（CHPT 主題） - 選擇卡片
 *
 * 選項需要多一點說明時，用卡片取代一排小圓點：選方案、選產線、選報表範本、選出貨方式。
 *
 *   - 每張卡片裡是真正的 radio（單選）或 checkbox（multiple）：
 *     單選用方向鍵切換、多選用 Tab + 空白鍵，表單與螢幕閱讀器行為都是原生的
 *   - 名稱是卡片標題，說明與標籤（例如「推薦」）以 aria-describedby 補充
 *   - 外層是 fieldset + legend；放在 ChptFormItem 裡時以 FormItem 的標籤命名
 *   - multiple 時可設 max：選滿後其他卡片暫時停用，並顯示「最多 N 項，已選 M 項」
 */
export interface CheckCardOption {
    value: string | number;
    title: string;
    description?: string;
    /** Material Symbols 圖示 */
    icon?: string;
    /** 標題旁的小標籤，例如「推薦」 */
    tag?: string;
    disabled?: boolean;
}
export type CheckCardValue = string | number | null | (string | number)[];
interface ChptCheckCardProps {
    /** 單選時是一個值；multiple 時是陣列 */
    modelValue?: CheckCardValue;
    options: CheckCardOption[];
    /** 多選 */
    multiple?: boolean;
    /** 多選上限（0 表示不限） */
    max?: number;
    /** 群組標籤（legend） */
    label?: string;
    /** 每張卡片的最小寬度；容器夠寬時自動排成多欄 */
    minWidth?: string;
    size?: 'sm' | 'md';
    disabled?: boolean;
    errorText?: string;
}
declare var __VLS_7: {
    option: CheckCardOption;
    checked: boolean;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_7) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptCheckCardProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: CheckCardValue) => any;
    "update:modelValue": (value: CheckCardValue) => any;
}, string, import("vue").PublicProps, Readonly<ChptCheckCardProps> & Readonly<{
    onChange?: ((value: CheckCardValue) => any) | undefined;
    "onUpdate:modelValue"?: ((value: CheckCardValue) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    max: number;
    size: "sm" | "md";
    modelValue: CheckCardValue;
    errorText: string;
    multiple: boolean;
    minWidth: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
