/**
 * ChptTabNavigation（CHPT 主題）- 頁籤導航
 *
 * 兩種使用模式：
 *
 * 1. 路由模式（預設）—— 環境中有 vue-router 時，以 <router-link> 導航，
 *    目前頁籤由當前路由自動判斷：
 *    ```vue
 *    <ChptTabNavigation :tabs="tabs" />
 *    ```
 *
 * 2. 受控模式 —— 傳入 activePath 即由外部決定選中項，
 *    不需要 router 也能運作（Storybook / 測試 / 非路由頁面）：
 *    ```vue
 *    <ChptTabNavigation :tabs="tabs" :active-path="current" @select="current = $event.path" />
 *    ```
 *
 * 之所以不再直接呼叫 useRoute()：那會讓元件硬性要求使用端一定要有 router 實例，
 * 沒有的話直接拿到 undefined 而崩潰。
 */
interface TabNavigationItem {
    path: string;
    label: string;
}
interface ChptTabNavigationProps {
    /** 頁籤清單 */
    tabs?: TabNavigationItem[];
    /** 字體大小 class */
    fontSize?: string;
    /**
     * 目前選中的路徑。提供時進入受控模式（不再讀取當前路由）。
     */
    activePath?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptTabNavigationProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (tab: TabNavigationItem) => any;
}, string, import("vue").PublicProps, Readonly<ChptTabNavigationProps> & Readonly<{
    onSelect?: ((tab: TabNavigationItem) => any) | undefined;
}>, {
    tabs: TabNavigationItem[];
    fontSize: string;
    activePath: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
