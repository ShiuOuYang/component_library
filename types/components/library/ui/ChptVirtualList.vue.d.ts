/**
 * ChptVirtualList（CHPT 主題） - 虛擬捲動清單
 *
 * 上萬筆的清單（料號、序號、Log）只畫看得到的那幾十列，捲起來還是順的。
 * 每一列同樣高（itemHeight）—— 這是讓捲動位置能直接算出來、不必量測每一列的前提。
 *
 * - 滾到接近底部時送出 reach-bottom，用來做「無限捲動」載入下一頁（loading 時不會重複送）
 * - 前面多了幾筆、少了幾筆（新的排在最前面、只留最新的 N 筆）時，正在看的那幾筆留在原位；捲在最上面時照常看到新的
 * - 螢幕閱讀器：只有畫出來的列在 DOM 裡，所以每列帶 aria-setsize / aria-posinset，
 *   讀到的是「第 1,234 項，共 10,000 項」而不是「共 30 項」
 * - ref 方法 scrollToIndex(i) 跳到某一列
 */
export interface ChptVirtualListProps<T> {
    items: T[];
    /** 每一列的高度（px） */
    itemHeight: number;
    /** 清單高度（CSS 值） */
    height?: string;
    /** 可視範圍上下各多畫幾列（捲快時不會看到空白） */
    overscan?: number;
    /** 取 key 的欄位；不給時用索引，前面多一筆時裡面的焦點、打到一半的字會跑到別列上 */
    keyField?: string;
    /** 距離底部多少 px 時送出 reach-bottom */
    threshold?: number;
    loading?: boolean;
    emptyText?: string;
    ariaLabel?: string;
}
declare const __VLS_export: <T>(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_exposed?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
    props: import("vue").PublicProps & __VLS_PrettifyLocal<ChptVirtualListProps<T> & {
        onScroll?: ((scrollTop: number) => any) | undefined;
        "onReach-bottom"?: (() => any) | undefined;
    }> & (typeof globalThis extends {
        __VLS_PROPS_FALLBACK: infer P;
    } ? P : {});
    expose: (exposed: import("vue").ShallowUnwrapRef<{
        scrollToIndex: (index: number, align?: "start" | "center" | "end") => void;
    }>) => void;
    attrs: any;
    slots: {
        default?: (props: {
            item: T;
            index: number;
        }) => any;
    } & {
        loading?: (props: {}) => any;
    } & {
        empty?: (props: {}) => any;
    };
    emit: {
        (e: "reach-bottom"): void;
        (e: "scroll", scrollTop: number): void;
    };
}>) => import("vue").VNode & {
    __ctx?: Awaited<typeof __VLS_setup>;
};
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_PrettifyLocal<T> = (T extends any ? {
    [K in keyof T]: T[K];
} : {
    [K in keyof T as K]: T[K];
}) & {};
