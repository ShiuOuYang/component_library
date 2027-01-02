import type { ColorVariant, ComponentSize } from '../shared/types/ui.types';
export interface TagListItem {
    /** 識別值（預設用 label） */
    key?: string | number;
    label: string;
    color?: ColorVariant | 'primary';
    /** 輪廓樣式（預設跟著 isOutline） */
    outline?: boolean;
    icon?: string;
}
type __VLS_Props = {
    /** 標籤：字串或物件 */
    items?: (string | TagListItem)[];
    /** 最多顯示幾個標籤（不含「+N」）；0 為不限制 */
    max?: number;
    /** collapse：單行、放不下收成 +N；wrap：換行全部顯示 */
    overflow?: 'collapse' | 'wrap';
    /** 群組名稱（例如「技能」）；預設語系「標籤」 */
    label?: string;
    color?: ColorVariant | 'primary';
    isOutline?: boolean;
    size?: ComponentSize;
    /** 每個標籤顯示關閉鈕 */
    closable?: boolean;
};
declare function recompute(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    recompute: typeof recompute;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (item: TagListItem, index: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClose?: ((item: TagListItem, index: number) => any) | undefined;
}>, {
    label: string;
    items: (string | TagListItem)[];
    max: number;
    size: ComponentSize;
    color: ColorVariant | "primary";
    isOutline: boolean;
    closable: boolean;
    overflow: "collapse" | "wrap";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
