/**
 * ChptMasterDetail 清單裡的一筆。
 *
 * ✅ 一筆一個元件：上下移動時只重畫換了選取的那兩筆
 */
import { type RowSlots } from '../../shared/useRowSlots';
type __VLS_Props = {
    item: unknown;
    /** 第幾筆 */
    index: number;
    selected: boolean;
    /** 外面給的插槽 */
    from: RowSlots;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    stop: () => any;
    choose: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onStop?: (() => any) | undefined;
    onChoose?: (() => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
