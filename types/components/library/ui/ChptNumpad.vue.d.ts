/**
 * ChptNumpad（CHPT 主題） - 螢幕數字鍵盤
 *
 * 用途：產線平板、觸控工作站輸入數量、重量、溫度 —— 沒有實體鍵盤，或戴手套點不準系統鍵盤的小按鍵。
 *   - 大按鍵（size 決定高度，lg 適合戴手套）；數字排列可選計算機式（789 在上）或電話式（123 在上）
 *   - 打開時現有的值是「選取」狀態：直接按數字會取代，按刪除才是修改
 *   - 按「確定」（或 Enter）才送出 v-model 並檢查範圍；超出範圍時顯示原因、不送出，也不偷偷夾到範圍內
 *     （數量打錯就該讓作業員看到，而不是被改成上限後照常過站）
 *   - 實體鍵盤也能用：聚焦後數字、小數點、Backspace、Delete（清除）、Enter（確定）、Esc（還原）
 *   - 整組只佔一個 Tab 停駐點；點按鍵不會把焦點搶走，接著用實體鍵盤也可以
 */
interface ChptNumpadProps {
    /** v-model 值（按確定才更新）；空白為 null */
    modelValue?: number | null;
    /** 最小值 */
    min?: number;
    /** 最大值 */
    max?: number;
    /** 最多幾位小數；0 = 只能整數（不顯示小數點鍵）；不設定為不限 */
    precision?: number;
    /** 可以輸入負數（顯示 ± 鍵）；不設定時有設 min 且 min < 0 才可以（沒設 min 時預設不能輸入負數） */
    allowNegative?: boolean;
    /** 最多幾位數字（不含負號與小數點） */
    maxDigits?: number;
    /** 可以確定空白（送出 null） */
    allowEmpty?: boolean;
    /** 標籤（顯示在數值上方，也是整組的 aria-label） */
    label?: string;
    /** 單位（顯示在數值右側） */
    unit?: string;
    /** 空白時顯示的文字 */
    placeholder?: string;
    /** 常用值（一排快速按鈕，按了填入、不會直接確定） */
    quickValues?: number[];
    /** 數字排列：calculator（789 在上，同實體數字鍵盤）、phone（123 在上） */
    layout?: 'calculator' | 'phone';
    /** 按鍵大小：sm 48px、md 56px、lg 72px（戴手套） */
    size?: 'sm' | 'md' | 'lg';
    /** 顯示確定鍵；不顯示時用 Enter 或 ref 的 confirm() */
    showConfirm?: boolean;
    /** 確定鍵文字 */
    confirmText?: string;
    /** 是否禁用 */
    disabled?: boolean;
    /** 唯讀（顯示值、按鍵無作用） */
    readonly?: boolean;
    /** 是否全寬 */
    fullWidth?: boolean;
    /** 掛載時聚焦（放在 Popover / Drawer 裡打開就能用實體鍵盤輸入） */
    autofocus?: boolean;
}
/** 確定：檢查空白與範圍，通過才送出；回傳是否送出 */
declare function confirm(): boolean;
/** 還原成目前的 v-model 值 */
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptNumpadProps, {
    focus: () => void | undefined;
    confirm: typeof confirm;
    clear: () => void;
    cancel: typeof cancel;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    cancel: () => any;
    input: (value: number | null) => any;
    confirm: (value: number | null) => any;
    "update:modelValue": (value: number | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptNumpadProps> & Readonly<{
    onCancel?: (() => any) | undefined;
    onInput?: ((value: number | null) => any) | undefined;
    onConfirm?: ((value: number | null) => any) | undefined;
    "onUpdate:modelValue"?: ((value: number | null) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    min: number;
    max: number;
    unit: string;
    precision: number;
    size: "sm" | "md" | "lg";
    fullWidth: boolean;
    modelValue: number | null;
    placeholder: string;
    readonly: boolean;
    layout: "calculator" | "phone";
    allowNegative: boolean;
    maxDigits: number;
    allowEmpty: boolean;
    quickValues: number[];
    showConfirm: boolean;
    confirmText: string;
    autofocus: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
