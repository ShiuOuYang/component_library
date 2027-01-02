/**
 * ChptCard（CHPT 主題） - 卡片容器元件
 *
 * 特性：
 * - 統一的標題 / 內容 / 底部插槽結構
 * - 支援 header、extra、footer 插槽
 * - 有聽 click 時鍵盤也停得到、按 Enter 一樣會觸發（不用自己加 tabindex）
 * - 完整 Props 型別定義
 */
type CardPadding = 'none' | 'sm' | 'md' | 'lg';
interface ChptCardProps {
    /** 標題 */
    title?: string;
    /** 前置圖示（Material Symbols） */
    icon?: string;
    /** 內邊距 */
    padding?: CardPadding;
    /** 是否全寬 */
    fullWidth?: boolean;
    /** 是否可 hover 效果 */
    hoverable?: boolean;
}
declare var __VLS_1: {}, __VLS_9: {}, __VLS_11: {}, __VLS_13: {};
type __VLS_Slots = {} & {
    header?: (props: typeof __VLS_1) => any;
} & {
    extra?: (props: typeof __VLS_9) => any;
} & {
    default?: (props: typeof __VLS_11) => any;
} & {
    footer?: (props: typeof __VLS_13) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptCardProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    click: (event: MouseEvent) => any;
}, string, import("vue").PublicProps, Readonly<ChptCardProps> & Readonly<{
    onClick?: ((event: MouseEvent) => any) | undefined;
}>, {
    title: string;
    fullWidth: boolean;
    icon: string;
    padding: CardPadding;
    hoverable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
