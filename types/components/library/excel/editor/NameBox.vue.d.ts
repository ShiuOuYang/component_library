/**
 * ChptExcelEditor 的名稱框：平常顯示作用中的是哪一格；打位址按 Enter 就跳過去，兩千列不用一直捲。
 *
 * B200、A1:C20、B:B、2:5、'Q1 Data'!A1 都可以；Esc、離開就是不跳了
 */
type __VLS_Props = {
    /** 作用中的那一格 */
    at: string;
    /** 跳到打的位址；沒有這一格的傳回 false */
    go: (address: string) => boolean;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    focus: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    cancel: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onCancel?: (() => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
