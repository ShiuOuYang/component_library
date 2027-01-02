import type { ButtonNativeType } from '../shared/types/ui.types';
/**
 * ChptButton（CHPT 主題） - 通用按鈕元件
 *
 * 特性：
 * - 完整 Props 型別定義（interface + withDefaults）
 * - 支援顏色、尺寸、圓角、輪廓樣式
 * - 內建 loading / disabled / badge 狀態
 * - 前後置圖示（Material Symbols）
 */
interface ChptButtonProps {
    /** 按鈕文字 */
    label?: string;
    /** 圖示名稱（Material Symbols） */
    icon?: string;
    /** 圖示位置 */
    iconPosition?: 'left' | 'right';
    /** 圖示顏色 class */
    iconColor?: string;
    /** 顏色 */
    color?: 'primary' | 'secondary' | 'success' | 'danger' | 'warning';
    /**
     * 尺寸（高度 24 / 32 / 40 / 48px，見 tokens.js 的 control）。
     * `3xs` 與 `2xs` 已過時：原本只有 8px / 10px，點不到，現與 `xs` 等同。
     */
    size?: '3xs' | '2xs' | 'xs' | 'sm' | 'md' | 'lg';
    /** 圓角 */
    rounded?: 'sm' | 'md' | 'lg' | 'full';
    /** 原生 button type */
    type?: ButtonNativeType;
    /** 是否為輪廓樣式 */
    isOutline?: boolean;
    /** 是否禁用 */
    disabled?: boolean;
    /** 是否載入中 */
    loading?: boolean;
    /** 是否顯示角標 */
    hasBadge?: boolean;
    /** 角標文字 */
    badgeText?: string | number;
    /** 角標背景色 */
    badgeBgColor?: string;
    /** 角標文字色 */
    badgeTextColor?: string;
    /** 自訂 class */
    class?: string;
}
declare var __VLS_12: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_12) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptButtonProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    click: (event: MouseEvent) => any;
}, string, import("vue").PublicProps, Readonly<ChptButtonProps> & Readonly<{
    onClick?: ((event: MouseEvent) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    loading: boolean;
    size: "3xs" | "2xs" | "xs" | "sm" | "md" | "lg";
    color: "primary" | "secondary" | "success" | "danger" | "warning";
    class: string;
    type: ButtonNativeType;
    icon: string;
    iconPosition: "left" | "right";
    iconColor: string;
    rounded: "sm" | "md" | "lg" | "full";
    isOutline: boolean;
    hasBadge: boolean;
    badgeText: string | number;
    badgeBgColor: string;
    badgeTextColor: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
