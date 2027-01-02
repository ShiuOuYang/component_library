/**
 * ChptAppShell（CHPT 主題） - 應用程式版面骨架
 *
 * 頁首 + 側欄 + 主內容的標準後台版面：
 * - 桌面：側欄常駐，可收合成只剩圖示的窄列（搭配 ChptMenu 的 collapsed）；收合狀態可記住（persistKey）
 * - 窄螢幕（寬度小於 breakpoint）：側欄變成從左邊滑出的抽屜（模態對話框：焦點困在裡面、Esc / 點遮罩關閉、
 *   關閉後焦點回到選單鈕）；點抽屜裡的連結自動關閉
 * - 「跳到主要內容」連結：鍵盤 Tab 第一下出現，略過頁首與側欄（WCAG 2.4.1）
 * - 寬度量的是元件本身（ResizeObserver），所以放在文件示範框裡（contained）也能正確切換
 *
 * 側欄插槽拿得到 collapsed / isMobile / close：
 * ```vue
 * <ChptAppShell persist-key="mes-shell">
 *   <template #header>…</template>
 *   <template #sidebar="{ collapsed }"><ChptMenu :items="menu" :collapsed="collapsed" /></template>
 *   <RouterView />
 * </ChptAppShell>
 * ```
 */
interface ChptAppShellProps {
    /** 側欄收合（v-model:collapsed；桌面才有效） */
    collapsed?: boolean;
    /** 記住收合狀態的 localStorage 鍵；不給不記 */
    persistKey?: string;
    /** 小於這個寬度（px）時側欄變抽屜 */
    breakpoint?: number;
    /** 側欄寬度 */
    sidebarWidth?: string;
    /** 收合後的寬度 */
    collapsedWidth?: string;
    /** 頁首高度 */
    headerHeight?: string;
    /** 抽屜（窄螢幕側欄）的名稱，預設「主選單」 */
    sidebarLabel?: string;
    /** 放在固定大小的容器裡（文件示範、內嵌預覽）：自己捲動、抽屜不蓋整個視窗 */
    contained?: boolean;
    /** 點抽屜裡的連結後自動關閉 */
    closeOnNavigate?: boolean;
    /** 主內容的 id（跳到主要內容的目標） */
    mainId?: string;
}
declare function openDrawer(): void;
declare function closeDrawer(): void;
declare function toggle(): void;
declare var __VLS_7: {
    collapsed: boolean;
    isMobile: boolean;
    toggle: typeof toggle;
}, __VLS_9: {
    collapsed: boolean;
    isMobile: boolean;
    close: typeof closeDrawer;
}, __VLS_17: {}, __VLS_19: {}, __VLS_33: {
    collapsed: boolean;
    isMobile: boolean;
    close: typeof closeDrawer;
};
type __VLS_Slots = {} & {
    header?: (props: typeof __VLS_7) => any;
} & {
    sidebar?: (props: typeof __VLS_9) => any;
} & {
    default?: (props: typeof __VLS_17) => any;
} & {
    footer?: (props: typeof __VLS_19) => any;
} & {
    sidebar?: (props: typeof __VLS_33) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptAppShellProps, {
    toggle: typeof toggle;
    openDrawer: typeof openDrawer;
    closeDrawer: typeof closeDrawer;
    isMobile: import("vue").Ref<boolean, boolean>;
    collapsed: import("vue").ComputedRef<boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    drawer: (open: boolean) => any;
    "update:collapsed": (collapsed: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptAppShellProps> & Readonly<{
    onDrawer?: ((open: boolean) => any) | undefined;
    "onUpdate:collapsed"?: ((collapsed: boolean) => any) | undefined;
}>, {
    collapsed: boolean;
    breakpoint: number;
    persistKey: string;
    sidebarWidth: string;
    collapsedWidth: string;
    headerHeight: string;
    sidebarLabel: string;
    contained: boolean;
    closeOnNavigate: boolean;
    mainId: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
