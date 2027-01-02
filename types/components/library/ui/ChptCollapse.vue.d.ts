/**
 * ChptCollapse（CHPT 主題） - 摺疊面板元件
 *
 * 特性：
 * - items 陣列定義面板
 * - 支援多面板 / 單面板展開
 * - 可透過插槽自訂內容
 * - 完整 Props / Emits 型別定義
 */
interface CollapseItem {
    title: string;
    content?: string;
}
interface ChptCollapseProps {
    /** 面板定義 */
    items?: CollapseItem[];
    /** 展開的面板 index（v-model） */
    modelValue?: number[];
    /** 是否允許同時展開多個 */
    multiple?: boolean;
}
declare var __VLS_14: `content-${number}`, __VLS_15: {
    item: CollapseItem;
};
type __VLS_Slots = {} & {
    [K in NonNullable<typeof __VLS_14>]?: (props: typeof __VLS_15) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptCollapseProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: number[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptCollapseProps> & Readonly<{
    "onUpdate:modelValue"?: ((value: number[]) => any) | undefined;
}>, {
    items: CollapseItem[];
    modelValue: number[];
    multiple: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
