/**
 * ChptCommandPalette（CHPT 主題） - 指令面板（Ctrl / ⌘ + K）
 *
 * 系統頁面一多，選單要點好幾層才找得到。指令面板讓使用者打幾個字就跳到頁面或執行動作：
 * 「工單」「spc」「切換深色」…
 *
 * - 模糊搜尋標籤、關鍵字、群組與說明（打「gd」也找得到 keywords 有 'gongdan' 的「工單查詢」）
 * - 方向鍵選擇、Enter 執行、Esc 關閉；input 是 combobox，結果以 aria-activedescendant 指向
 * - 指令可以給 to（有 vue-router 時切換頁面）或 perform（執行函式）
 * - recentKey：記住最近用過的指令（localStorage），沒輸入時列在最上面
 * - hotkey：全域快捷鍵（預設 mod+k，mod 在 Mac 是 ⌘、其他是 Ctrl）；false 為不綁
 */
export interface CommandItem {
    id: string;
    label: string;
    /** 分組名稱（沒輸入時依此分組；搜尋時顯示在右側） */
    group?: string;
    /** 額外的搜尋字（英文代號、拼音、舊名稱…） */
    keywords?: string[];
    description?: string;
    /** Material Symbols 圖示名稱 */
    icon?: string;
    /** 顯示用的快捷鍵（例如 'mod+s'）；只顯示，不會綁定 */
    shortcut?: string;
    disabled?: boolean;
    /** 切換到這個路由（需要 vue-router） */
    to?: string;
    /** 執行的動作 */
    perform?: () => void | Promise<void>;
}
interface ChptCommandPaletteProps {
    /** 是否開啟（v-model） */
    modelValue?: boolean;
    commands: CommandItem[];
    /** 全域快捷鍵；false 為不綁 */
    hotkey?: string | false;
    placeholder?: string;
    emptyText?: string;
    /** 對話框名稱（螢幕閱讀器念的） */
    title?: string;
    /** 記住最近使用的指令（localStorage 的鍵）；不給則不記 */
    recentKey?: string;
    /** 最近使用最多列幾個 */
    maxRecent?: number;
    /** 搜尋結果最多列幾個 */
    maxResults?: number;
}
declare function close(): void;
declare var __VLS_25: {
    query: string;
};
type __VLS_Slots = {} & {
    empty?: (props: typeof __VLS_25) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptCommandPaletteProps, {
    open: () => void;
    close: typeof close;
    toggle: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: CommandItem) => any;
    "update:modelValue": (open: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptCommandPaletteProps> & Readonly<{
    onSelect?: ((item: CommandItem) => any) | undefined;
    "onUpdate:modelValue"?: ((open: boolean) => any) | undefined;
}>, {
    title: string;
    modelValue: boolean;
    placeholder: string;
    emptyText: string;
    hotkey: string | false;
    recentKey: string;
    maxRecent: number;
    maxResults: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
