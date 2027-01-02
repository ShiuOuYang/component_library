import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptInputNumber（CHPT 主題） - 數字輸入框
 *
 * 用途：數量、門檻值、百分比這類「只能是數字、有上下限」的欄位。
 * 用一般的 ChptInput type="number" 會遇到的問題這裡都處理了：
 *   - 打字途中不夾限：要輸入 15 而 min=10 時，打出第一個「1」不會被改成 10
 *     （離開欄位或按 Enter 才驗證、夾到範圍內）
 *   - 小數步進沒有浮點誤差：0.1 + 0.2 顯示 0.3，不是 0.30000000000000004
 *   - 鍵盤：↑↓ 加減一步、PageUp / PageDown 十步、Home / End 跳到上下限
 *   - 打錯字（「abc」）時還原成原本的值，而不是變成 NaN；中文鍵盤打的全形數字、「12。5」照收
 *   - 手機跳出數字鍵盤：只有整數（precision 0）的沒有小數點；會有負數的（min 是負的，或加 signed）打得出負號
 *   - 螢幕閱讀器：role="spinbutton" 並帶目前值與上下限
 */
interface ChptInputNumberProps {
    /** v-model 值；空白時為 null */
    modelValue?: number | null;
    /** 最小值 */
    min?: number;
    /** 最大值 */
    max?: number;
    /** 每一步的增減量 */
    step?: number;
    /** 小數位數（固定顯示幾位）；不設定時依輸入與 step 自動決定 */
    precision?: number;
    /** 會有負數（溫度、偏差）而沒有設 min 時加上：iPhone 的數字鍵盤沒有負號，要換成打得出來的鍵盤 */
    signed?: boolean;
    /** 標籤 */
    label?: string;
    /** 佔位符 */
    placeholder?: string;
    /** 單位（顯示在數字右側，例如 %、pcs） */
    unit?: string;
    /** 尺寸（高度與按鈕、輸入框同一套 control token） */
    size?: ComponentSize;
    /** 是否顯示 − / + 按鈕 */
    controls?: boolean;
    /** 是否禁用 */
    disabled?: boolean;
    /** 是否唯讀 */
    readonly?: boolean;
    /** 是否全寬 */
    fullWidth?: boolean;
    /** 錯誤訊息 */
    errorText?: string;
    /** 輸入框本身的名稱（沒有可見標籤時，例如區間的「最小值」） */
    ariaLabel?: string;
    /** 強制顯示錯誤狀態（外層元件自己顯示錯誤訊息時用） */
    invalid?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptInputNumberProps, {
    focus: () => void | undefined;
    blur: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: (event: FocusEvent) => any;
    change: (value: number | null, oldValue: number | null) => any;
    focus: (event: FocusEvent) => any;
    "update:modelValue": (value: number | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptInputNumberProps> & Readonly<{
    onBlur?: ((event: FocusEvent) => any) | undefined;
    onChange?: ((value: number | null, oldValue: number | null) => any) | undefined;
    onFocus?: ((event: FocusEvent) => any) | undefined;
    "onUpdate:modelValue"?: ((value: number | null) => any) | undefined;
}>, {
    invalid: boolean;
    disabled: boolean;
    label: string;
    min: number;
    max: number;
    step: number;
    unit: string;
    precision: number;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: number | null;
    placeholder: string;
    readonly: boolean;
    errorText: string;
    signed: boolean;
    controls: boolean;
    ariaLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
