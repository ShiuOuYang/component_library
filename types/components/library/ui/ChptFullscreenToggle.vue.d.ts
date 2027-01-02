/**
 * ChptFullscreenToggle（CHPT 主題） - 全螢幕切換按鈕
 *
 * 放在看板、儀表板、圖表卡片的右上角。target 不給時整頁全螢幕；
 * keepAwake 時全螢幕期間螢幕不會自動關閉（電視牆、產線看板）。
 * 瀏覽器不支援（例如 iPhone）時不顯示。
 */
interface ChptFullscreenToggleProps {
    /** 要全螢幕的元素；不給時整頁 */
    target?: HTMLElement | null;
    /** 全螢幕期間保持螢幕常亮 */
    keepAwake?: boolean;
    /** 顯示文字（「全螢幕」/「離開全螢幕」）；預設只有圖示 */
    label?: boolean;
    disabled?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptFullscreenToggleProps, {
    enter: () => Promise<boolean>;
    exit: () => Promise<boolean>;
    toggle: () => Promise<boolean>;
    isFullscreen: Readonly<import("vue").Ref<boolean, boolean>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (fullscreen: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptFullscreenToggleProps> & Readonly<{
    onChange?: ((fullscreen: boolean) => any) | undefined;
}>, {
    disabled: boolean;
    target: HTMLElement | null;
    label: boolean;
    keepAwake: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
