import { type KeyValueItem } from '../shared/keyValue';
/**
 * ChptKeyValueEditor（CHPT 主題） - 鍵值編輯器
 *
 * 設備參數、HTTP 標頭、標籤的自訂欄位、條碼的附加資料…一列一組「名稱 = 值」，可以增減。
 * v-model 是 `[{ key, value }]`（保留順序、允許暫時的空白列）；要物件時用 toKeyValueObject()。
 *
 * - 重複的名稱標紅並說明（allowDuplicate 可關掉）；validate() 回傳有沒有問題
 * - 在「名稱」欄貼上多行 `key=value`、`key: value`，或從 Excel 複製兩欄，自動拆成多列
 * - 值欄按 Enter 跳到下一列（最後一列時新增一列）；空白列的名稱欄按 Backspace 刪掉這列
 * - keyOptions：名稱的建議清單（datalist）
 * - 新增、刪除、貼上以 announce() 念出來；刪除後焦點留在附近的欄位
 */
interface ChptKeyValueEditorProps {
    /** 鍵值對（v-model） */
    modelValue?: KeyValueItem[];
    /** 整組的標題 */
    label?: string;
    /** 欄位名稱（預設「名稱」「值」） */
    keyLabel?: string;
    valueLabel?: string;
    keyPlaceholder?: string;
    valuePlaceholder?: string;
    /** 名稱的建議清單 */
    keyOptions?: readonly string[];
    /** 最少 / 最多幾列 */
    min?: number;
    max?: number;
    /** 允許重複的名稱 */
    allowDuplicate?: boolean;
    /** 比對重複時不分大小寫（HTTP 標頭） */
    ignoreCase?: boolean;
    addText?: string;
    emptyText?: string;
    /** 在新增鈕旁提示可以貼上多行 */
    pasteHint?: boolean;
    disabled?: boolean;
    readonly?: boolean;
}
declare function add(item?: Partial<KeyValueItem>): void;
/** 沒有重複的名稱、也沒有「有值卻沒名稱」的列 */
declare function validate(): boolean;
declare const __VLS_export: import("vue").DefineComponent<ChptKeyValueEditorProps, {
    add: typeof add;
    validate: typeof validate;
    focus: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: KeyValueItem[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptKeyValueEditorProps> & Readonly<{
    "onUpdate:modelValue"?: ((value: KeyValueItem[]) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    min: number;
    max: number;
    modelValue: KeyValueItem[];
    readonly: boolean;
    emptyText: string;
    ignoreCase: boolean;
    valueLabel: string;
    allowDuplicate: boolean;
    addText: string;
    keyLabel: string;
    keyPlaceholder: string;
    valuePlaceholder: string;
    keyOptions: readonly string[];
    pasteHint: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
