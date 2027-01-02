/**
 * ChptBackTop（CHPT 主題） - 回到頂端
 *
 * 捲超過 visibilityHeight 才出現的浮動按鈕。捲動容器預設是元件所在的那個（自動偵測），
 * 也可用 target 指定。
 *
 * 回到頂端後焦點移到容器最上面的標題（沒有標題就是容器本身）：
 * 否則按鈕消失、焦點掉回 <body>，鍵盤使用者得從頁首重新 Tab。
 * 使用者設定「減少動態效果」時直接跳到頂端，不做平滑捲動。
 */
interface ChptBackTopProps {
    /** 捲動容器（選擇器或元素）；不給時自動偵測 */
    target?: string | HTMLElement;
    /** 捲超過多少 px 才出現 */
    visibilityHeight?: number;
    right?: number;
    bottom?: number;
    label?: string;
}
declare function toTop(): void;
declare var __VLS_7: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_7) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptBackTopProps, {
    scrollToTop: typeof toTop;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    click: () => any;
}, string, import("vue").PublicProps, Readonly<ChptBackTopProps> & Readonly<{
    onClick?: (() => any) | undefined;
}>, {
    right: number;
    bottom: number;
    target: string | HTMLElement;
    label: string;
    visibilityHeight: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
