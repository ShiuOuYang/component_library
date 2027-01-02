/**
 * ChptIcon（CHPT 主題） - 通用圖示元件
 *
 * 基於 Material Symbols 字型，透過 CSS 變數控制
 * FILL / WGHT / GRAD 等字型變量屬性。
 *
 * 特性：
 * - 完整 Props 型別定義
 * - 支援 fill / weight / grade 字型變量
 * - 支援尺寸、顏色、hover 顏色、透明度
 * - 一致性寫法（interface + withDefaults + computed）
 */
interface ChptIconProps {
    /** 填滿程度 0~1 */
    fill?: number | string;
    /** 字重 100~700 */
    weight?: number | string;
    /** 字級 -25~200 */
    grade?: number | string;
    /** 尺寸（px 數字或字級字串） */
    size?: number | string;
    /**
     * 顏色：主題色名（如 content-secondary / accent / danger），會組成 text-{color}。
     * 主題色名一定有產生（tailwind.config.js 的 safelist）；帶數字的色階（primary-300）不保證。
     * current：跟著旁邊的文字，或跟著自己寫在 class 裡的字色
     */
    color?: string;
    /** hover 顏色：同 color 的主題色名，組成 hover:text-{color} */
    hoverColor?: string;
    /** 透明度（0~1 字串） */
    opacity?: string;
}
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptIconProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptIconProps> & Readonly<{}>, {
    fill: number | string;
    weight: number | string;
    grade: number | string;
    size: number | string;
    color: string;
    hoverColor: string;
    opacity: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
