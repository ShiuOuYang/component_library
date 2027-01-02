/**
 * ChptDarkModeToggle（CHPT 主題） - 深色模式切換元件
 *
 * 整合原 DarkModeToggle 與 SimpleDarkModeToggle，以 variant 切換外觀：
 * - variant="fancy"：華麗 SVG 動畫切換（小熊飛行員）
 * - variant="simple"：簡單亮/暗按鈕
 *
 * 狀態一律委派給 useDarkMode()（module-scoped 全域單例），因此：
 * - 頁面上放幾顆切換鈕都會同步
 * - 切換會真正掛上 <html class="dark">，Tailwind 的 dark: 與 token 變數才會生效
 * - 使用者選擇會存進 localStorage，重新整理後保留
 */
type ChptDarkModeVariant = 'fancy' | 'simple';
interface ChptDarkModeProps {
    /** 外觀模式 */
    variant?: ChptDarkModeVariant;
    /** 初始深色模式狀態；僅在使用者尚未做過選擇（仍為 system）時套用 */
    initialDarkMode?: boolean;
    /** 是否顯示「跟隨系統」控制選項 */
    showControls?: boolean;
    /**
     * @deprecated 已無作用。主題現在一律同步到 <html> 與 <body>，
     * 由 useDarkMode() 統一處理，保留此 prop 只為不破壞既有呼叫端。
     */
    syncBodyByDefault?: boolean;
    /** 受控模式：由外部指定深色與否（v-model:darkMode） */
    darkMode?: boolean;
}
declare function handleToggle(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptDarkModeProps, {
    toggle: typeof handleToggle;
    isDarkMode: import("vue").ComputedRef<boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    toggle: (value: boolean) => any;
    "update:darkMode": (value: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptDarkModeProps> & Readonly<{
    onToggle?: ((value: boolean) => any) | undefined;
    "onUpdate:darkMode"?: ((value: boolean) => any) | undefined;
}>, {
    darkMode: boolean;
    variant: ChptDarkModeVariant;
    initialDarkMode: boolean;
    showControls: boolean;
    syncBodyByDefault: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
