/**
 * ChptSavedViews（CHPT 主題） - 已存檢視
 *
 * 把目前的篩選 / 排序 / 欄位設定存成有名字的「檢視」，下次一鍵套用：
 * - 選檢視 → 送 `apply(state, view)`，由父層把 state 套回篩選列與表格
 * - 目前的 state 與檢視存的不同時顯示「已修改」，可「儲存」覆寫或「還原」
 * - 另存新檢視、重新命名、刪除、設為預設（預設檢視在載入時自動套用）
 * - `builtin` 的檢視（例如「全部」「我的工單」）不能改名、刪除、覆寫，只能另存
 * - 本身是受控元件（v-model:views）；要存在瀏覽器裡用 `useSavedViews(key)`，要存到後端就自己接 update:views
 *
 * ```vue
 * <ChptSavedViews v-model="viewId" v-model:views="views" :state="filters" @apply="(s) => Object.assign(filters, s)" />
 * ```
 */
export interface SavedView<S = unknown> {
    id: string;
    name: string;
    /** 這個檢視存的狀態（篩選、排序、欄位…） */
    state: S;
    /** 載入時自動套用 */
    isDefault?: boolean;
    /** 內建檢視：不能改名、刪除、覆寫 */
    builtin?: boolean;
}
interface ChptSavedViewsProps {
    /** 目前套用的檢視 id（v-model） */
    modelValue?: string | null;
    /** 檢視清單（v-model:views） */
    views?: SavedView[];
    /** 目前的狀態（用來判斷「已修改」與另存） */
    state?: unknown;
    /** 載入時套用檢視：有目前檢視（例如從儲存還原）就套用它，否則套用預設檢視。篩選另外存在網址時設 false */
    applyOnMount?: boolean;
    placement?: 'bottom-start' | 'bottom' | 'bottom-end' | 'top-start' | 'top' | 'top-end';
    width?: string;
    disabled?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptSavedViewsProps, {
    modified: import("vue").ComputedRef<boolean>;
    active: import("vue").ComputedRef<SavedView<unknown> | null>;
    open: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (id: string | null) => any;
    apply: (state: unknown, view: SavedView<unknown>) => any;
    remove: (view: SavedView<unknown>) => any;
    create: (view: SavedView<unknown>) => any;
    update: (view: SavedView<unknown>) => any;
    "update:views": (views: SavedView<unknown>[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptSavedViewsProps> & Readonly<{
    "onUpdate:modelValue"?: ((id: string | null) => any) | undefined;
    onApply?: ((state: unknown, view: SavedView<unknown>) => any) | undefined;
    onRemove?: ((view: SavedView<unknown>) => any) | undefined;
    onCreate?: ((view: SavedView<unknown>) => any) | undefined;
    onUpdate?: ((view: SavedView<unknown>) => any) | undefined;
    "onUpdate:views"?: ((views: SavedView<unknown>[]) => any) | undefined;
}>, {
    disabled: boolean;
    width: string;
    modelValue: string | null;
    state: undefined;
    placement: "bottom-start" | "bottom" | "bottom-end" | "top-start" | "top" | "top-end";
    views: SavedView[];
    applyOnMount: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
