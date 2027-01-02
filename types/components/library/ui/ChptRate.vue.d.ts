/**
 * ChptRate（CHPT 主題） - 評分
 *
 * 1 ~ count 顆星，v-model 是整數（0 = 未評分）。
 *
 * 無障礙：可以操作時是 WAI-ARIA radiogroup ——
 *   - 整組只有一個 Tab 停駐點；← → ↑ ↓ 直接改分數（跟原生單選鈕一樣），Home / End 到 1 / 最高
 *   - 每顆星的名稱是 texts 裡的文字（「很差」…「很好」），沒給時是「3 星」
 *   - allowClear：再點一次目前的分數會清成 0（鍵盤按 Delete / Backspace）
 * 唯讀時改成 role="img"，一次唸出「評分 4 / 5」—— 不需要 5 個不能操作的單選鈕。

 */
interface ChptRateProps {
    /** v-model：分數（0 = 未評分） */
    modelValue?: number;
    /** 星星數 */
    count?: number;
    /** Material Symbols 圖示名稱 */
    icon?: string;
    /** 各分數的文字（長度 = count）；作為每顆星的名稱，showText 時也顯示在旁邊 */
    texts?: string[];
    showText?: boolean;
    /** 再點一次目前的分數可清除 */
    allowClear?: boolean;
    readonly?: boolean;
    disabled?: boolean;
    size?: 'sm' | 'md' | 'lg';
    /** 填滿時的顏色 */
    color?: 'warning' | 'danger' | 'accent';
    /** 無障礙名稱（放在有標籤的 ChptFormItem 裡時自動用標籤） */
    ariaLabel?: string;
    /**
     * 半顆星：可以評 0.5 為單位（點星星左半邊 = 半顆，方向鍵每次 0.5）；唯讀時平均分四捨五入到 0.5 顯示。
     * 可操作時改用 role="slider"
     */
    allowHalf?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptRateProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: number) => any;
    "update:modelValue": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptRateProps> & Readonly<{
    onChange?: ((value: number) => any) | undefined;
    "onUpdate:modelValue"?: ((value: number) => any) | undefined;
}>, {
    disabled: boolean;
    count: number;
    size: "sm" | "md" | "lg";
    color: "warning" | "danger" | "accent";
    icon: string;
    modelValue: number;
    readonly: boolean;
    ariaLabel: string;
    texts: string[];
    showText: boolean;
    allowClear: boolean;
    allowHalf: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
