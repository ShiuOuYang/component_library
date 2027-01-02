/**
 * ChptBadge（CHPT 主題） - 徽章 / 角標元件
 *
 * 特性：
 * - 疊在內容的角落（預設右上角）；沒有放內容時，跟旁邊的文字排在一起
 * - 支援計數、圓點、溢出上限
 * - 可自訂顏色、位置
 * - 完整 Props 型別定義
 */
type BadgeStatus = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'dark';
interface ChptBadgeProps {
    /** 顯示數量 */
    count?: number;
    /** 是否為純圓點 */
    isDot?: boolean;
    /** 顯示上限（超過顯示 max+） */
    max?: number;
    /** 是否顯示（0 時可隱藏） */
    showZero?: boolean;
    /** 狀態色 */
    status?: BadgeStatus;
    /** 疊在內容的哪個角落 */
    position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
    /** 往外移多少（px） */
    offset?: number;
    /** 自訂背景色 */
    color?: string;
}
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptBadgeProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptBadgeProps> & Readonly<{}>, {
    count: number;
    max: number;
    status: BadgeStatus;
    position: "top-right" | "top-left" | "bottom-right" | "bottom-left";
    color: string;
    offset: number;
    isDot: boolean;
    showZero: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
