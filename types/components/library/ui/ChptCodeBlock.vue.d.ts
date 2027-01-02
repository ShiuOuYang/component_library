/**
 * ChptCodeBlock（CHPT 主題） - 程式碼展示區塊
 *
 * 設計模式：
 * - 完整 Props 型別定義（interface + withDefaults）
 * - 支援程式語言標籤、縮排整理、提示信息
 * - 一致性寫法（interface + withDefaults + computed）
 */
type CodeTipType = 'info' | 'warning' | 'success' | 'error';
interface ChptCodeBlockProps {
    /** 程式碼內容 */
    code?: string;
    /** 程式語言類型（裝飾用） */
    language?: string;
    /** 是否移除多餘的縮排 */
    trimIndent?: boolean;
    /** 提示信息（HTML：可含 <code> 等標記；不要放使用者輸入的內容） */
    tip?: string;
    /** 提示類型 */
    tipType?: CodeTipType;
    /** 提示標題 */
    tipTitle?: string;
}
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    tip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptCodeBlockProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptCodeBlockProps> & Readonly<{}>, {
    code: string;
    language: string;
    tip: string;
    trimIndent: boolean;
    tipType: CodeTipType;
    tipTitle: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
