export type HighlightTone = 'warning' | 'accent' | 'success' | 'danger' | 'info' | 'bold';
type __VLS_Props = {
    /** 原文 */
    text?: string | number | null;
    /** 關鍵字：字串或字串陣列 */
    query?: string | string[] | null;
    /** 字串 query 以空白拆成多個關鍵字 */
    splitWords?: boolean;
    /** 區分大小寫 */
    caseSensitive?: boolean;
    /** 整字比對（只在英數字邊界生效） */
    wholeWord?: boolean;
    /** 標示的顏色；bold 只加粗不上底色 */
    tone?: HighlightTone;
    /** 每個關鍵字輪流用不同顏色（忽略 tone） */
    multicolor?: boolean;
    /** 自訂 <mark> 的 class（取代 tone） */
    markClass?: string;
    /** 外層元素 */
    tag?: string;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    count: import("vue").ComputedRef<number>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    text: string | number | null;
    tag: string;
    query: string | string[] | null;
    tone: HighlightTone;
    splitWords: boolean;
    caseSensitive: boolean;
    wholeWord: boolean;
    multicolor: boolean;
    markClass: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
