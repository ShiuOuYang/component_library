/**
 * ChptTooltip（CHPT 主題）- 通用提示框
 *
 * 整合原 CommonTooltip，提供直覺的 content 觸發：
 * - 透過 slot 包裝觸發元素（hover / focus）即顯示
 * - content prop + #content 插槽自訂內容
 * - placement 定位 + showArrow 箭頭 + theme 主題
 */
type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';
type TooltipTheme = 'dark' | 'light' | 'info' | 'warning' | 'error';
interface ChptTooltipProps {
    /** 提示內容 */
    content?: string;
    /** 位置 */
    placement?: TooltipPlacement;
    /** 主題 */
    theme?: TooltipTheme;
    /** 顯示箭頭 */
    showArrow?: boolean;
    /** 最大寬度（Tailwind max-w class） */
    maxWidth?: string;
    /** 是否禁用 */
    disabled?: boolean;
}
declare var __VLS_1: {}, __VLS_15: {
    content: string;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
} & {
    content?: (props: typeof __VLS_15) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptTooltipProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    hide: () => any;
    show: () => any;
}, string, import("vue").PublicProps, Readonly<ChptTooltipProps> & Readonly<{
    onHide?: (() => any) | undefined;
    onShow?: (() => any) | undefined;
}>, {
    disabled: boolean;
    placement: TooltipPlacement;
    maxWidth: string;
    content: string;
    theme: TooltipTheme;
    showArrow: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
