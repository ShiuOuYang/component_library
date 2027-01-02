/**
 * ChptToolbar（CHPT 主題） - 響應式工具列
 *
 * 一排動作按鈕（表格上方的操作、看板頁首、編輯器工具列）。寬度不夠時，
 * 放不下的按鈕自動收進最後的「更多」選單，手機上不會擠成好幾行或溢出。
 *
 * 鍵盤照 WAI-ARIA toolbar：
 *   - 整排只佔一個 Tab 停留點（roving tabindex），← → 移動（略過停用、頭尾循環），Home / End 跳到頭尾
 *   - 「更多」也在輪替裡；在它上面按 ↓ / Enter 開選單，選單內的操作同 ChptDropdown
 *   - 再次 Tab 進來時回到上次停留的按鈕
 *
 * 只有圖示的按鈕（iconOnly）以 label 當名稱並顯示 title 提示。
 */
export interface ToolbarItem {
    /** 識別值；沒有時用 label 認 */
    key?: string | number;
    label: string;
    /** Material Symbols 圖示 */
    icon?: string;
    /** 只顯示圖示（label 當名稱） */
    iconOnly?: boolean;
    disabled?: boolean;
    /** 危險動作（紅色） */
    danger?: boolean;
    /** 主要動作（實心強調色） */
    primary?: boolean;
    /** 在這一項前面畫分隔線 */
    divided?: boolean;
}
interface ChptToolbarProps {
    items: ToolbarItem[];
    /** 工具列名稱（預設取語系「工具列」） */
    label?: string;
    size?: 'sm' | 'md';
    /** 放不下時收進「更多」；false 則換行 */
    overflow?: boolean;
    /** 「更多」選單往哪邊展開；工具列貼在畫面底部時用 top */
    menuSide?: 'bottom' | 'top';
}
declare function recompute(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptToolbarProps, {
    recompute: typeof recompute;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    action: (item: ToolbarItem) => any;
}, string, import("vue").PublicProps, Readonly<ChptToolbarProps> & Readonly<{
    onAction?: ((item: ToolbarItem) => any) | undefined;
}>, {
    label: string;
    size: "sm" | "md";
    overflow: boolean;
    menuSide: "bottom" | "top";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
