type __VLS_Props = {
    /** 快捷鍵：'mod+k'、'ctrl+shift+p'、'esc'、'shift+?' */
    hotkey?: string;
    /** 平台：auto 依瀏覽器判斷；文件或說明頁要固定顯示時用 mac / other */
    platform?: 'auto' | 'mac' | 'other';
    /** 尺寸 */
    size?: 'sm' | 'md';
};
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    size: "sm" | "md";
    platform: "auto" | "mac" | "other";
    hotkey: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
