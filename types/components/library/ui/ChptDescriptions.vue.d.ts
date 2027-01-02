/**
 * ChptDescriptions（CHPT 主題） - 描述清單
 *
 * 用途：呈現一筆資料的欄位與值 —— 工單明細、料號資訊、機台參數。
 * 比用 ChptTable 塞一列資料好讀，也比手刻 grid 一致。
 *
 * 語意上是 <dl> / <dt> / <dd>，螢幕閱讀器會把欄位名與值配對唸出。
 * 窄螢幕（< 640px）自動變成一欄。
 */
export interface DescriptionItem {
    /** 識別值（預設用標籤） */
    key?: string | number;
    label: string;
    value?: string | number | null;
    /** 佔幾欄（不超過 column） */
    span?: number;
}
interface ChptDescriptionsProps {
    items: DescriptionItem[];
    /** 標題 */
    title?: string;
    /** 一列幾欄 */
    column?: number;
    /** 表格式外框（標籤有底色） */
    bordered?: boolean;
    /** 標籤與值：左右並排或上下堆疊 */
    layout?: 'horizontal' | 'vertical';
    /** 左右並排時標籤的固定寬度（例如 '6rem'），讓值對齊 */
    labelWidth?: string;
    /** 文字大小 */
    size?: 'sm' | 'md';
    /** 值是空的（null / undefined / ''）時顯示的文字 */
    emptyText?: string;
}
declare var __VLS_1: {}, __VLS_3: {}, __VLS_5: {
    item: DescriptionItem;
    index: number;
};
type __VLS_Slots = {} & {
    title?: (props: typeof __VLS_1) => any;
} & {
    extra?: (props: typeof __VLS_3) => any;
} & {
    value?: (props: typeof __VLS_5) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptDescriptionsProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptDescriptionsProps> & Readonly<{}>, {
    title: string;
    column: number;
    size: "sm" | "md";
    labelWidth: string;
    emptyText: string;
    layout: "horizontal" | "vertical";
    bordered: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
