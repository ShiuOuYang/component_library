/**
 * ChptList —— 通知、待辦、最近活動這類「一筆一行」的清單
 *
 * - 沒給插槽時用預設版面：item.avatar / title / description / extra
 * - loading 且還沒有資料：骨架；已有資料時在底部顯示「載入中」，不會整個清單閃掉
 * - hasMore：底部「載入更多」按鈕；加 infinite 則捲到底自動送出 load-more（IntersectionObserver）
 * - error：底部（或第一頁就失敗時在中間）顯示「載入失敗・重試」；showEnd：到底時顯示「已經到底了，共 N 筆」
 * - 分頁狀態可以交給 useInfiniteScroll：`<ChptList v-bind="feed.bind.value" infinite />`
 * - grid：卡片格狀排列（每張卡最小寬度 px）
 *
 * 上萬筆請用 ChptVirtualList；這個元件會把所有項目都畫出來。
 */
export interface ChptListProps<T> {
    items?: T[];
    /** 每筆的唯一鍵欄位（預設用 id，沒有時用索引） */
    itemKey?: string;
    header?: string;
    footer?: string;
    bordered?: boolean;
    /** 項目之間的分隔線 */
    split?: boolean;
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    hasMore?: boolean;
    infinite?: boolean;
    loadMoreText?: string;
    /** 載入失敗（有值時底部顯示「載入失敗・重試」，按重試送出 load-more；infinite 不會再自動載入） */
    error?: unknown;
    /** 沒有下一頁時在底部顯示「已經到底了，共 N 筆」 */
    showEnd?: boolean;
    emptyText?: string;
    /** 格狀排列：每張卡片的最小寬度（px） */
    grid?: number;
}
declare const __VLS_export: <T>(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_exposed?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
    props: import("vue").PublicProps & __VLS_PrettifyLocal<ChptListProps<T> & {
        "onLoad-more"?: (() => any) | undefined;
    }> & (typeof globalThis extends {
        __VLS_PROPS_FALLBACK: infer P;
    } ? P : {});
    expose: (exposed: {}) => void;
    attrs: any;
    slots: {
        header?: (props: {}) => any;
    } & {
        empty?: (props: {}) => any;
    } & {
        default?: (props: {
            item: T;
            index: number;
        }) => any;
    } & {
        actions?: (props: {
            item: T;
            index: number;
        }) => any;
    } & {
        footer?: (props: {}) => any;
    };
    emit: (evt: "load-more") => void;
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
