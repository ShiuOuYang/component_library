import { type VNode } from 'vue';
/**
 * ChptPageSwitcher（CHPT 主題） - 側邊頁面切換器
 *
 * 左側邊緣滑出面板，支援自訂頁面清單與標題。
 * 滑鼠移到細長條上就打開、移開收起；鍵盤（Tab 到細長條按 Enter）與手指按一下打開，Esc 或點外面收起。
 *
 * 導覽方式（依序取用第一個可用的）：
 *   1. 監聽 @select 事件自行處理
 *   2. 環境中有 vue-router 時自動 router.push()
 *
 * 目前頁面由 activePath 決定；未提供時才回頭讀當前路由。
 *
 * 註：原本這裡內建了 /ncn-dashboard、/yield-monitor、/spc-monitor 三個預設頁面，
 * 那是某一個應用的路由設定，不屬於通用組件庫，已移除 —— pages 現在是必要輸入。
 */
interface PageSwitchItem {
    path: string;
    title: string;
    icon?: VNode;
}
interface ChptPageSwitcherProps {
    /** 面板標題 */
    title?: string;
    /** 頁面選項清單 */
    pages?: PageSwitchItem[];
    /** 底部提示文字 */
    footerHint?: string;
    /** 目前頁面路徑。提供時進入受控模式（不再讀取當前路由） */
    activePath?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptPageSwitcherProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (page: PageSwitchItem) => any;
}, string, import("vue").PublicProps, Readonly<ChptPageSwitcherProps> & Readonly<{
    onSelect?: ((page: PageSwitchItem) => any) | undefined;
}>, {
    title: string;
    pages: PageSwitchItem[];
    activePath: string;
    footerHint: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
