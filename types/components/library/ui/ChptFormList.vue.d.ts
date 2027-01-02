/**
 * ChptFormList（CHPT 主題） - 動態增減的表單列
 *
 * 一筆單據裡有好幾列要輸入的情況：檢驗單的多筆量測值、工單的多個料號、出貨單的多個箱號…
 * 綁定一個陣列（v-model），每一列的內容由預設插槽決定。
 *
 * 搭配 ChptForm 驗證：插槽的 path('value') 給出這一列欄位的路徑（例如 measures.0.value），
 * 放在 <ChptFormItem :prop="path('value')"> 上；規則在 ChptForm 寫一次 'measures.*.value' 就套用到每一列。
 *
 * - min / max 限制列數（刪到 min 時刪除鈕停用、到 max 時新增鈕停用）
 * - 新增後聚焦到新的一列；新增 / 刪除以 aria-live 念出來
 * - sortable：每一列有上移 / 下移鈕
 */
export interface ChptFormListProps<T> {
    modelValue: T[];
    /** 陣列在 ChptForm model 裡的路徑（例如 'measures'）；給插槽的 path() 用 */
    prop?: string;
    /** 整組的標題（也是螢幕閱讀器念的群組名稱） */
    label?: string;
    /** 每一列的名稱（沒有 label 時用來念「量測 第 2 筆」） */
    itemLabel?: string;
    /** 新增一列時的初始值；不給時為空物件 */
    createItem?: () => T;
    /** 最少幾列（刪到這個數量時不能再刪） */
    min?: number;
    /** 最多幾列 */
    max?: number;
    /** 顯示上移 / 下移鈕 */
    sortable?: boolean;
    /** 每列左側顯示序號 */
    showIndex?: boolean;
    disabled?: boolean;
    addText?: string;
    emptyText?: string;
}
declare const __VLS_export: <T>(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_exposed?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
    props: import("vue").PublicProps & __VLS_PrettifyLocal<ChptFormListProps<T> & {
        onAdd?: ((item: T, index: number) => any) | undefined;
        "onUpdate:modelValue"?: ((value: T[]) => any) | undefined;
        onRemove?: ((item: T, index: number) => any) | undefined;
    }> & (typeof globalThis extends {
        __VLS_PROPS_FALLBACK: infer P;
    } ? P : {});
    expose: (exposed: import("vue").ShallowUnwrapRef<{
        add: (item?: T, at?: number) => Promise<number>;
        remove: (index: number) => void;
        move: (index: number, delta: number) => void;
    }>) => void;
    attrs: any;
    slots: {
        header?: (props: {
            count: number;
        }) => any;
    } & {
        empty?: (props: {}) => any;
    } & {
        default?: (props: {
            item: T;
            index: number;
            path: (field?: string) => string;
            remove: () => void;
            moveUp: () => void;
            moveDown: () => void;
            canRemove: boolean;
        }) => any;
    };
    emit: {
        (e: "update:modelValue", value: T[]): void;
        (e: "add", item: T, index: number): void;
        (e: "remove", item: T, index: number): void;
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
