/**
 * ChptEmpty（CHPT 主題） - 空狀態元件
 *
 * 特性：
 * - 可自訂圖示、標題、說明
 * - 支援 action 插槽放置操作按鈕
 * - 完整 Props 型別定義
 */
interface ChptEmptyProps {
    /** 圖示（Material Symbols） */
    icon?: string;
    /** 標題 */
    title?: string;
    /** 說明文字 */
    description?: string;
    /** 圖示尺寸（px） */
    iconSize?: number | string;
    /** 圖示顏色：主題色名（如 content-disabled、accent、danger） */
    iconColor?: string;
    /** 是否全寬 */
    fullWidth?: boolean;
}
declare var __VLS_7: {}, __VLS_9: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_7) => any;
} & {
    action?: (props: typeof __VLS_9) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptEmptyProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptEmptyProps> & Readonly<{}>, {
    title: string;
    fullWidth: boolean;
    icon: string;
    iconColor: string;
    description: string;
    iconSize: number | string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
