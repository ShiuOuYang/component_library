/**
 * ChptDropdown（CHPT 主題） - 動作選單（下拉選單按鈕）
 *
 * 用途：把一組「動作」收進一顆按鈕（表格列的「更多」、工具列的「匯出 ▾」）。
 * 要選一個「值」請用 ChptSelect；要篩選請用 ChptFilter。
 *
 * 行為照 WAI-ARIA 的 menu button：
 *   - 觸發鈕：Enter / Space / ↓ 開啟並聚焦第一項，↑ 開啟並聚焦最後一項
 *   - 選單內：↑ ↓ 移動（略過停用項、頭尾循環），Home / End 跳到頭尾，
 *     打字跳到該字開頭的項目，Enter / Space 執行
 *   - Escape 關閉並把焦點還給觸發鈕；Tab 或點外面關閉
 */
export interface DropdownItem {
    /** 識別值（select 事件會帶回整個 item）；沒有時用 label 認 */
    key?: string | number;
    label: string;
    /** Material Symbols 圖示名稱 */
    icon?: string;
    disabled?: boolean;
    /** 危險動作（刪除等），以紅色顯示 */
    danger?: boolean;
    /** 在這一項上方畫分隔線 */
    divided?: boolean;
    /** 右側顯示的快捷鍵提示（僅顯示用） */
    shortcut?: string;
}
interface ChptDropdownProps {
    /** 選單項目 */
    items: DropdownItem[];
    /** 觸發鈕文字 */
    label?: string;
    /** 觸發鈕圖示 */
    icon?: string;
    /** 選單位置 */
    placement?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
    /** 觸發鈕尺寸 */
    size?: 'xs' | 'sm' | 'md' | 'lg';
    /** 禁用 */
    disabled?: boolean;
}
declare function toggle(): void;
declare function onTriggerKeydown(event: KeyboardEvent): void;
declare var __VLS_1: {
    open: boolean;
    toggle: typeof toggle;
    attrs: {
        id: string;
        'aria-haspopup': "menu";
        'aria-expanded': boolean;
        'aria-controls': string | undefined;
    };
    onKeydown: typeof onTriggerKeydown;
};
type __VLS_Slots = {} & {
    trigger?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptDropdownProps, {
    open: () => Promise<void>;
    close: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: () => any;
    select: (item: DropdownItem) => any;
    open: () => any;
}, string, import("vue").PublicProps, Readonly<ChptDropdownProps> & Readonly<{
    onClose?: (() => any) | undefined;
    onSelect?: ((item: DropdownItem) => any) | undefined;
    onOpen?: (() => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    size: "xs" | "sm" | "md" | "lg";
    icon: string;
    placement: "bottom-start" | "bottom-end" | "top-start" | "top-end";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
