import { type Editor } from '@tiptap/vue-3';
/**
 * ChptRichTextEditor（CHPT 主題） - 富文字編輯器（Tiptap）
 *
 * 異常描述、改善報告、公告這類需要粗體、清單、連結的長文字。v-model 是 HTML 字串。
 *
 * - 工具列可以自訂（toolbar）；按鈕以 aria-pressed 表示目前格式，左右方向鍵在按鈕之間移動（roving tabindex）
 * - 連結只接受 http / https / mailto（擋掉 javascript: 這類網址）；輸入框在工具列下方，不用瀏覽器的 prompt
 * - 放在 ChptFormItem 裡：標籤、必填、錯誤訊息以 aria 屬性接到編輯區
 * - maxLength：顯示字數，超過時邊框變紅（不會截掉使用者打的字）
 * - 輸出只有 Tiptap schema 認得的標籤（貼上的 <script>、style 屬性會被丟掉）；顯示時仍請依你的環境做伺服器端過濾
 */
export type RichTextTool = 'bold' | 'italic' | 'underline' | 'strike' | 'heading2' | 'heading3' | 'bulletList' | 'orderedList' | 'blockquote' | 'codeBlock' | 'link' | 'undo' | 'redo' | 'clear' | '|';
interface ChptRichTextEditorProps {
    modelValue?: string;
    placeholder?: string;
    /** 工具列按鈕（'|' 是分隔線）；空陣列不顯示工具列 */
    toolbar?: RichTextTool[];
    disabled?: boolean;
    /** 唯讀：不顯示工具列、不能編輯 */
    readonly?: boolean;
    minHeight?: number;
    maxHeight?: number;
    /** 最多幾個字（只提示，不截斷） */
    maxLength?: number;
    showCount?: boolean;
    /** 沒有 ChptFormItem 時的名稱（螢幕閱讀器） */
    ariaLabel?: string;
    errorText?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptRichTextEditorProps, {
    /** Tiptap 的 editor 實例（進階用途） */
    editor: import("vue").ShallowRef<Editor | undefined, Editor | undefined>;
    focus: () => boolean | undefined;
    /** 純文字內容 */
    getText: () => string;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: () => any;
    focus: () => any;
    "update:modelValue": (html: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptRichTextEditorProps> & Readonly<{
    onBlur?: (() => any) | undefined;
    onFocus?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((html: string) => any) | undefined;
}>, {
    disabled: boolean;
    toolbar: RichTextTool[];
    modelValue: string;
    placeholder: string;
    readonly: boolean;
    errorText: string;
    showCount: boolean;
    ariaLabel: string;
    maxHeight: number;
    minHeight: number;
    maxLength: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
