/**
 * ChptEditableText（CHPT 主題） - 行內文字編輯
 *
 * 不用另外開對話框就能改名：產線名稱、看板標題、配方名稱、備註。
 * 平常是普通文字（可當標題），點一下變成輸入框。
 *
 *   - 顯示時文字本身是按鈕（Tab 停得到、Enter / Space 進入編輯），名稱是「文字，編輯 ○○」
 *   - 編輯時 Enter 儲存（多行時 Ctrl / ⌘ + Enter）、Esc 取消；點到外面預設儲存（blurAction 可改成取消）
 *   - 另有 ✓ / ✕ 按鈕給觸控使用者
 *   - required / validate 不通過時留在編輯狀態，錯誤以 aria-describedby 連到輸入框
 *   - 值沒變不送事件；結束後焦點回到文字上
 */
interface ChptEditableTextProps {
    /** 目前的文字（v-model） */
    modelValue?: string;
    /** 這段文字是什麼（輸入框名稱「編輯 ○○」） */
    label?: string;
    /** 空白時顯示的提示 */
    placeholder?: string;
    /** 外層標籤：當標題時用 h1–h4 */
    tag?: 'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3' | 'h4';
    /** 字級 */
    size?: 'sm' | 'md' | 'lg' | 'xl' | 'inherit';
    /** 多行（textarea；Ctrl / ⌘ + Enter 儲存） */
    multiline?: boolean;
    /** 不可空白 */
    required?: boolean;
    /** 自訂驗證：回傳字串表示錯誤訊息 */
    validate?: (value: string) => string | true | null | undefined;
    /** 最大長度 */
    maxlength?: number;
    /** 儲存前去掉頭尾空白 */
    trim?: boolean;
    /** 輸入框失焦時要儲存還是取消 */
    blurAction?: 'save' | 'cancel';
    /** 顯示 ✓ / ✕ 按鈕 */
    showActions?: boolean;
    /** 停用 */
    disabled?: boolean;
}
declare function startEdit(): Promise<void>;
declare const __VLS_export: import("vue").DefineComponent<ChptEditableTextProps, {
    edit: typeof startEdit;
    save: () => boolean;
    cancel: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    cancel: () => any;
    change: (value: string, oldValue: string) => any;
    "update:modelValue": (value: string) => any;
    edit: () => any;
}, string, import("vue").PublicProps, Readonly<ChptEditableTextProps> & Readonly<{
    onCancel?: (() => any) | undefined;
    onChange?: ((value: string, oldValue: string) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
    onEdit?: (() => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    tag: "span" | "div" | "p" | "h1" | "h2" | "h3" | "h4";
    size: "sm" | "md" | "lg" | "xl" | "inherit";
    trim: boolean;
    modelValue: string;
    placeholder: string;
    required: boolean;
    validate: (value: string) => string | true | null | undefined;
    maxlength: number;
    showActions: boolean;
    multiline: boolean;
    blurAction: "save" | "cancel";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
