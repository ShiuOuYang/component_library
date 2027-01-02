import { type DropdownItem } from './ChptDropdown.vue';
import type { ButtonNativeType } from '../shared/types/ui.types';
/**
 * ChptSplitButton（CHPT 主題） - 分割按鈕
 *
 * 一個最常用的主動作 + 一顆箭頭展開其他相關動作，例如「儲存 ▾」（另存新檔、存成範本）、
 * 「匯出 Excel ▾」（CSV、PDF）。主動作一鍵完成，次要動作不佔版面。
 *
 *   - 兩顆都是真正的按鈕：Tab 會依序停在主動作與箭頭上
 *   - 箭頭是 menu button（aria-haspopup / aria-expanded），名稱預設「更多動作」
 *   - 選單的鍵盤操作沿用 ChptDropdown：↓ / ↑ / Enter / Space 開啟、方向鍵移動、Esc 關閉並還焦點
 *   - loading 時主動作顯示轉圈，兩顆都暫時不能按，避免重複送出
 *
 * 只要選單、沒有主動作時請用 ChptDropdown。
 */
interface ChptSplitButtonProps {
    /** 主動作文字 */
    label: string;
    /** 主動作圖示（Material Symbols） */
    icon?: string;
    /** 下拉選單的其他動作 */
    items: DropdownItem[];
    /** 顏色（與 ChptButton 相同） */
    color?: 'primary' | 'secondary' | 'success' | 'danger' | 'warning';
    /** 尺寸；沒給時看 ChptConfigProvider，再沒有是 md */
    size?: 'xs' | 'sm' | 'md' | 'lg';
    /** 輪廓樣式 */
    isOutline?: boolean;
    /** 整個停用 */
    disabled?: boolean;
    /** 主動作執行中 */
    loading?: boolean;
    /** 只停用選單（主動作仍可按） */
    menuDisabled?: boolean;
    /** 箭頭按鈕的名稱（預設取語系「更多動作」） */
    menuLabel?: string;
    /** 選單位置 */
    placement?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
    /** 主動作的原生 type（放在表單裡當送出鈕時用 submit） */
    type?: ButtonNativeType;
}
declare const __VLS_export: import("vue").DefineComponent<ChptSplitButtonProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    click: (event: MouseEvent) => any;
    close: () => any;
    select: (item: DropdownItem) => any;
    open: () => any;
}, string, import("vue").PublicProps, Readonly<ChptSplitButtonProps> & Readonly<{
    onClick?: ((event: MouseEvent) => any) | undefined;
    onClose?: (() => any) | undefined;
    onSelect?: ((item: DropdownItem) => any) | undefined;
    onOpen?: (() => any) | undefined;
}>, {
    disabled: boolean;
    loading: boolean;
    size: "xs" | "sm" | "md" | "lg";
    color: "primary" | "secondary" | "success" | "danger" | "warning";
    type: ButtonNativeType;
    icon: string;
    isOutline: boolean;
    placement: "bottom-start" | "bottom-end" | "top-start" | "top-end";
    menuLabel: string;
    menuDisabled: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
