export interface SortChange {
    item: SortItem;
    from: SortTarget;
    to: SortTarget;
}
export interface ChptSortableListProps {
    /** 項目（v-model；巢狀時用 children） */
    modelValue?: SortItem[];
    /** 最多幾層（1 = 平面清單） */
    maxDepth?: number;
    /** 每層縮排（px） */
    indent?: number;
    /** 只能用把手拖曳；false 時整列都可以拖 */
    handle?: boolean;
    /** 同名的清單之間可以互相拖曳 */
    group?: string;
    /** 接受從其他清單拖進來 */
    put?: boolean;
    /** 自訂規則：能不能放到 parent 底下（null 為最上層） */
    canDrop?: ((item: SortItem, parent: SortItem | null) => boolean) | null;
    /** 清單名稱（螢幕閱讀器） */
    label?: string;
    emptyText?: string;
    disabled?: boolean;
}
import type { SortItem, SortTarget } from '../shared/sortableList';
declare const _default: typeof __VLS_export;
export default _default;
declare const __VLS_export: __VLS_WithSlots<import("vue").DefineComponent<ChptSortableListProps, {
    /** 收合 / 展開某一項 */
    toggle: (id: string) => void;
    /** 全部展開 */
    expandAll: () => Set<string>;
    /** 全部收合（有子項的） */
    collapseAll: () => Set<string>;
    /** item 是否在 ancestor 底下（含自己） */
    isDescendant: (ancestorId: string, id: string) => boolean;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (change: SortChange) => any;
    add: (change: SortChange) => any;
    "update:modelValue": (items: SortItem[]) => any;
    remove: (change: SortChange) => any;
}, string, import("vue").PublicProps, Readonly<ChptSortableListProps> & Readonly<{
    onChange?: ((change: SortChange) => any) | undefined;
    onAdd?: ((change: SortChange) => any) | undefined;
    "onUpdate:modelValue"?: ((items: SortItem[]) => any) | undefined;
    onRemove?: ((change: SortChange) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    modelValue: SortItem[];
    group: string;
    emptyText: string;
    put: boolean;
    handle: boolean;
    indent: number;
    maxDepth: number;
    canDrop: ((item: SortItem, parent: SortItem | null) => boolean) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>, {
    item?: (props: {
        item: SortItem;
        depth: number;
        dragging: boolean;
        grabbed: boolean;
    }) => any;
}>;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
