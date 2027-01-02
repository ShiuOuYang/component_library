import type { DropdownItem } from './ChptDropdown.vue';
/**
 * ChptContextMenu（CHPT 主題） - 右鍵選單
 *
 * 包住目標區域（表格、樹、畫布…），在上面按右鍵、用手指長按、或在目標裡按 Shift+F10 / 選單鍵時，在游標（或焦點元素）旁打開選單。
 * - 項目格式沿用 ChptDropdown 的 DropdownItem，另外可以有 children（子選單）與 checked（勾選項）
 * - select 事件會帶回右鍵點到的元素（target）：表格裡可以從 target.closest('tr') 知道是哪一列
 * - 超出視窗時往內移；子選單放在右側，右邊放不下時改放左側
 * - 點外面、把點到的東西捲走時關閉；頁面別處捲動、資料更新不會關
 * - 鍵盤照 WAI-ARIA menu：↓ ↑ Home End 移動（略過停用）、→ / Enter 開子選單、← 關子選單、Enter / 空白鍵執行、Escape 關一層、Tab 全關
 * - 關閉時焦點還給打開前的元素，不捲頁面；那個元素已經不在了就還給它外面那一層
 *
 * 🔧 Windows 的選單鍵放開時，瀏覽器還會在焦點上送一次 contextmenu，那時焦點已經在選單裡：
 *    選單上也要擋，不然瀏覽器自己的選單會蓋在上面
 */
export interface ContextMenuItem extends DropdownItem {
    /** 子選單 */
    children?: ContextMenuItem[];
    /** 勾選項：true / false 時顯示成可勾選的項目（menuitemcheckbox） */
    checked?: boolean;
}
export interface ContextMenuContext {
    /** 右鍵點到的元素（鍵盤打開時是當時的焦點元素） */
    target: Element | null;
    /** 選單打開的位置（視窗座標） */
    x: number;
    y: number;
}
export interface ChptContextMenuProps {
    items: ContextMenuItem[];
    /** 停用：右鍵照瀏覽器預設 */
    disabled?: boolean;
    /** 選單的無障礙名稱 */
    label?: string;
    /**
     * 打開前呼叫；回傳 false 不打開（例如右鍵點在空白處時）。
     * 可以回傳新的項目陣列，依點到的位置換選單內容
     */
    beforeOpen?: (ctx: ContextMenuContext) => boolean | ContextMenuItem[] | void;
}
declare const _default: typeof __VLS_export;
export default _default;
declare const __VLS_export: __VLS_WithSlots<import("vue").DefineComponent<ChptContextMenuProps, {
    /** 在視窗座標 (x, y) 打開；target 會帶進 select 事件 */
    openAt: (x: number, y: number, target?: Element | null) => Promise<void>;
    /** 關閉 */
    close: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: () => any;
    select: (item: ContextMenuItem, ctx: ContextMenuContext) => any;
    open: (ctx: ContextMenuContext) => any;
}, string, import("vue").PublicProps, Readonly<ChptContextMenuProps> & Readonly<{
    onClose?: (() => any) | undefined;
    onSelect?: ((item: ContextMenuItem, ctx: ContextMenuContext) => any) | undefined;
    onOpen?: ((ctx: ContextMenuContext) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    beforeOpen: (ctx: ContextMenuContext) => boolean | ContextMenuItem[] | void;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>, {
    default?: (props: {}) => any;
}>;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
