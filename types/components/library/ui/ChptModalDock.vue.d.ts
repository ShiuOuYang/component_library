/**
 * ChptModalDock（CHPT 主題） - 視窗口袋列
 *
 * 整合原 ModalDock：顯示被最小化的 window 模式視窗。
 * 設計模式：
 * - 完整 Props 型別定義（interface + withDefaults）
 * - 一致性寫法（interface + withDefaults）
 */
interface ChptModalDockProps {
    /** z-index 層級 */
    zIndex?: number;
}
declare const __VLS_export: import("vue").DefineComponent<ChptModalDockProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptModalDockProps> & Readonly<{}>, {
    zIndex: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
