/**
 * ChptExcelEditor 的一列。
 *
 * ✅ 一列一個元件：換一格只重畫前後兩列，打字只重畫那一列，其他列不用再比一次
 */
type __VLS_Props = {
    r: number;
    /** 作用中的 */
    active: number;
    /** 選取範圍的頭尾 */
    from: number;
    to: number;
    /** 填充控點 */
    handle: number;
    /** 正在編輯的 */
    editing: number;
    /** 放輸入框的：正在編輯的，或焦點在這裡、隨時可以打字的 */
    field: number;
    /** 找到的，一欄一個逗號：「3,7,」 */
    hits?: string;
    /** 打到一半的公式用到的，一塊一段：「從第幾欄,到第幾欄,是不是第一列,到第幾列,第幾個;」。離最後一列還遠的只寫下一列，拖的時候中間的列才不用重畫 */
    refs?: string;
    /** 複製、剪下的：「從第幾欄,到第幾欄,是不是第一列,到第幾列」 */
    mark?: string;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
