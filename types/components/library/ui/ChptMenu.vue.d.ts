import { type MenuItem, type MenuKey } from './chptMenuContext';
/**
 * ChptMenu（CHPT 主題） - 導覽選單
 *
 * 側欄（vertical，可收合成只剩圖示）或頂部列（horizontal）的網站導覽。
 * 一組「動作」請用 ChptDropdown；頁內分頁請用 ChptTabs。
 *
 * 無障礙：照 WAI-ARIA 的 disclosure navigation，**不是** role="menu"。
 *   role="menu" 是給應用程式選單（像桌面軟體的「檔案 ▸」）用的，會讓螢幕閱讀器進入
 *   另一套操作模式、而且 Tab 只能停一次；網站導覽用一般的清單 + 連結才是對的：
 *   - <nav aria-label> 包住整個選單；作用中的頁面帶 aria-current="page"
 *   - 有子選單的項目是 <button aria-expanded aria-controls>，Enter / Space 展開
 *   - 有網址的項目是真正的 <a href>：可以中鍵開新分頁、複製連結
 *   - 浮出子選單（水平 / 收合模式）：Escape 關閉並把焦點還給按鈕；焦點離開或點外面也會關
 *   - 收合模式的文字仍保留給螢幕閱讀器（sr-only），滑鼠停留時以 title 顯示
 *
 * 作用中的項目：有 v-model 時用它；沒有時依目前路由自動比對 item.to（取最長的前綴），
 * 沒有 router 或項目都沒寫 to 時記著最後點的那一項。
 */
export type { MenuItem } from './chptMenuContext';
interface ChptMenuProps {
    items: MenuItem[];
    /** v-model：作用中的項目 key（不綁時依路由判斷，沒有路由可比對時記著點過的） */
    modelValue?: MenuKey | null;
    /** v-model:openKeys：內嵌模式展開中的子選單 */
    openKeys?: MenuKey[];
    mode?: 'vertical' | 'horizontal';
    /** 側欄收合成只剩圖示（vertical 才有效） */
    collapsed?: boolean;
    /** 同一層只允許展開一個子選單 */
    accordion?: boolean;
    /** 內嵌模式每一層的縮排（px） */
    indent?: number;
    /** 側欄寬度（CSS 值，預設 15rem；收合時固定 4rem） */
    width?: string;
    /** 導覽區的名稱（同一頁有多個 <nav> 時要能區分） */
    ariaLabel?: string;
}
declare function close(key: MenuKey): void;
declare const __VLS_export: import("vue").DefineComponent<ChptMenuProps, {
    /** 展開某個子選單（內嵌模式） */
    open: (key: MenuKey) => void;
    close: typeof close;
    closeAll: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: MenuItem) => any;
    "update:modelValue": (key: MenuKey) => any;
    "update:openKeys": (keys: MenuKey[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptMenuProps> & Readonly<{
    onSelect?: ((item: MenuItem) => any) | undefined;
    "onUpdate:modelValue"?: ((key: MenuKey) => any) | undefined;
    "onUpdate:openKeys"?: ((keys: MenuKey[]) => any) | undefined;
}>, {
    width: string;
    mode: "vertical" | "horizontal";
    modelValue: MenuKey | null;
    ariaLabel: string;
    indent: number;
    collapsed: boolean;
    openKeys: MenuKey[];
    accordion: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
