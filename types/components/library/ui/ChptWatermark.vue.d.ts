/**
 * ChptWatermark（CHPT 主題） - 浮水印
 *
 * 在內容上鋪一層斜排的文字（使用者帳號、時間、「機密」），截圖外流時追得到來源。
 *
 * - 用 SVG 產生背景圖（不需要 canvas），淺色 / 深色主題都用半透明，兩邊都看得到又不擋內容
 * - pointer-events: none：不影響點擊、選取文字
 * - aria-hidden：螢幕閱讀器不必唸浮水印
 *
 * ⚠️ 浮水印是嚇阻與追查用，不是防護：看得到畫面的人一定能移除它。真正的機密請做權限控管。
 */
interface ChptWatermarkProps {
    /** 文字；陣列時每個元素一行 */
    content: string | string[];
    /** 旋轉角度 */
    rotate?: number;
    fontSize?: number;
    /** 文字顏色（任何 CSS 色值）；預設是半透明的中性灰，兩個主題都適用 */
    color?: string;
    /** 每一格之間的間距（px） */
    gap?: [number, number];
    zIndex?: number;
}
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptWatermarkProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptWatermarkProps> & Readonly<{}>, {
    color: string;
    gap: [number, number];
    fontSize: number;
    rotate: number;
    zIndex: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
