/**
 * ChptPinInput（CHPT 主題） - 驗證碼 / PIN 輸入
 *
 * 簡訊驗證碼、設備解鎖 PIN、主管授權碼：固定長度、一格一個字。v-model 是字串（已填的部分）。
 *
 *   - 打一個字自動跳下一格；在已填的格子打字是取代
 *   - 貼上（或手機簡訊自動填入，整串會進到第一格）自動拆到各格
 *   - Backspace：格子有字刪掉這個字；空格子刪前一個字並回到前一格
 *   - ← → 移動、Home / End 跳到頭尾
 *   - 只能從前往後填：點到後面的空格時焦點移到第一個空格，值不會有洞
 *   - 整組只有一個 Tab 停靠點（第一個空格），再按一次 Tab 就到下一個欄位
 *   - 全部填滿時送出 complete
 *
 * type：numeric（只收數字，手機叫出數字鍵盤）或 alphanumeric（英數，自動轉大寫）。
 * mask：用密碼框顯示圓點（PIN 碼）。
 */
interface ChptPinInputProps {
    /** v-model：已填的字 */
    modelValue?: string;
    /** 格數 */
    length?: number;
    /** 可輸入的字元 */
    type?: 'numeric' | 'alphanumeric';
    /** 遮蔽輸入（顯示圓點） */
    mask?: boolean;
    /** 每幾格中間加一個分隔線（0 = 不分組），例如 3 → 123–456 */
    groupSize?: number;
    label?: string;
    disabled?: boolean;
    size?: 'sm' | 'md' | 'lg';
    errorText?: string;
}
/** 聚焦第一個空格（全滿時最後一格） */
declare function focus(): void;
declare function clear(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptPinInputProps, {
    focus: typeof focus;
    clear: typeof clear;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: string) => any;
    complete: (value: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptPinInputProps> & Readonly<{
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
    onComplete?: ((value: string) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    mask: boolean;
    size: "sm" | "md" | "lg";
    length: number;
    type: "numeric" | "alphanumeric";
    modelValue: string;
    errorText: string;
    groupSize: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
