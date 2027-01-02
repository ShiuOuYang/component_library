import type { ComponentSize, ColorVariant } from '../shared/types/ui.types';
/**
 * ChptTag（CHPT 主題） - 標籤 / 膠囊元件
 *
 * 特性：
 * - 多種顏色語意、尺寸、可選圖示
 * - 支援可關閉（closable）與關閉事件
 * - 完整 Props / Emits 型別定義
 */
interface ChptTagProps {
    /** 標籤文字 */
    label?: string;
    /** 顏色語意 */
    color?: ColorVariant | 'primary';
    /** 是否為輪廓樣式 */
    isOutline?: boolean;
    /** 尺寸 */
    size?: ComponentSize;
    /** 前置圖示（Material Symbols） */
    icon?: string;
    /** 是否可關閉 */
    closable?: boolean;
}
declare var __VLS_1: {}, __VLS_9: {};
type __VLS_Slots = {} & {
    icon?: (props: typeof __VLS_1) => any;
} & {
    default?: (props: typeof __VLS_9) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptTagProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (event: MouseEvent) => any;
}, string, import("vue").PublicProps, Readonly<ChptTagProps> & Readonly<{
    onClose?: ((event: MouseEvent) => any) | undefined;
}>, {
    label: string;
    size: ComponentSize;
    color: ColorVariant | "primary";
    icon: string;
    isOutline: boolean;
    closable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
