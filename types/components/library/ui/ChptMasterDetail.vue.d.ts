declare const __VLS_export: <T>(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_exposed?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
    props: import("vue").PublicProps & __VLS_PrettifyLocal<{
        items?: T[];
        /** 每一筆的唯一識別：欄位名稱或函式（預設 'id'） */
        itemKey?: string | ((item: T) => string | number);
        /** 選取的那一筆的 key（v-model） */
        modelValue?: (string | number) | null;
        /** auto：依容器寬度切換；split：固定左右並排；stack：固定兩頁 */
        mode?: "auto" | "split" | "stack";
        /** 容器寬度達到多少（px）才左右並排 */
        breakpoint?: number;
        /** 左右並排時清單的寬度 */
        listWidth?: string;
        /** 左右並排、還沒選時自動選第一筆 */
        autoSelect?: boolean;
        listLabel?: string;
        detailLabel?: string;
        backText?: string;
        emptyText?: string;
        listEmptyText?: string;
    } & {
        onSelect?: ((item: T) => any) | undefined;
        onBack?: (() => any) | undefined;
        "onUpdate:modelValue"?: ((key: (string | number) | null) => any) | undefined;
    }> & (typeof globalThis extends {
        __VLS_PROPS_FALLBACK: infer P;
    } ? P : {});
    expose: (exposed: import("vue").ShallowUnwrapRef<{
        /** 兩頁模式回到清單 */
        back: () => void;
        /** 把焦點放到清單（目前那一筆） */
        focusList: () => void | undefined;
        /** 把焦點放到明細 */
        focusDetail: () => void | undefined;
    }>) => void;
    attrs: any;
    slots: {
        'list-header'?: (props: {
            count: number;
        }) => any;
    } & {
        'list-empty'?: (props: {}) => any;
    } & {
        detail?: (props: {
            item: T & ({} | null);
            index: number;
            back: () => void;
            split: boolean;
        }) => any;
    } & {
        empty?: (props: {}) => any;
    };
    emit: {
        (e: "update:modelValue", key: (string | number) | null): void;
        (e: "select", item: T): void;
        (e: "back"): void;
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
