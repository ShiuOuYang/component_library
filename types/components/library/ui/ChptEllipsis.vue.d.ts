/**
 * ChptEllipsis（CHPT 主題） - 文字過長時截斷
 *
 * 料號說明、異常描述、備註這類長度不定的文字：超過 lines 行就截斷。
 *   - 只有真的被截斷時，才出現 title 提示與「展開」按鈕（用實際量測判斷，不是看字數）
 *   - 「展開 / 收起」是 aria-expanded 的按鈕
 *   - 螢幕閱讀器永遠讀得到全文（截斷只是視覺上的 CSS，文字都還在 DOM 裡）
 */
interface ChptEllipsisProps {
    text?: string;
    /** 顯示幾行 */
    lines?: number;
    /** 被截斷時顯示「展開」按鈕 */
    expandable?: boolean;
    /** 被截斷時滑鼠停留顯示全文（title） */
    tooltip?: boolean;
    expandText?: string;
    collapseText?: string;
    /** 撐滿父元素寬度 */
    block?: boolean;
}
declare function measure(): void;
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptEllipsisProps, {
    measure: typeof measure;
    expanded: import("vue").Ref<boolean, boolean>;
    overflowing: import("vue").Ref<boolean, boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    toggle: (expanded: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptEllipsisProps> & Readonly<{
    onToggle?: ((expanded: boolean) => any) | undefined;
}>, {
    text: string;
    lines: number;
    block: boolean;
    tooltip: boolean;
    expandable: boolean;
    expandText: string;
    collapseText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
