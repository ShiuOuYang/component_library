/**
 * ChptSkeleton（CHPT 主題） - 骨架屏 / 載入佔位元件
 *
 * 特性：
 * - loading 為 true 時顯示骨架列，可調整數量與寬度
 * - loading 為 false 時顯示預設插槽內容
 * - 完整 Props 型別定義
 */
interface ChptSkeletonProps {
    /** 是否載入中 */
    loading?: boolean;
    /** 骨架列數 */
    rows?: number;
    /** 每列寬度（百分比或陣列可逐列指定） */
    rowWidth?: number | string | Array<number | string>;
    /** 行高（px） */
    rowHeight?: number | string;
    /** 骨架底色 class */
    color?: string;
    /** 是否全寬 */
    fullWidth?: boolean;
}
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptSkeletonProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptSkeletonProps> & Readonly<{}>, {
    rows: number;
    loading: boolean;
    color: string;
    fullWidth: boolean;
    rowHeight: number | string;
    rowWidth: number | string | Array<number | string>;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
