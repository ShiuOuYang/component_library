declare const __VLS_export: import("vue").DefineComponent<{}, {
    /** 上次打的留著，選起來：接著打就換掉 */
    focus(part?: "text" | "to"): void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    close: () => any;
    undo: () => any;
}, string, import("vue").PublicProps, Readonly<{}> & Readonly<{
    onClose?: (() => any) | undefined;
    onUndo?: (() => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, true, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
