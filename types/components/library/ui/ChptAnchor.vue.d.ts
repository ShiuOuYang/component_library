/**
 * ChptAnchor（CHPT 主題） - 頁內目錄（錨點導覽）
 *
 * 長頁面旁邊的「本頁內容」：點了捲到該區塊，捲動時自動標示目前讀到哪一段。
 *
 * - 捲動容器自動偵測（第一個區塊實際在捲的祖先），不必手動指定；需要時用 container 覆寫
 * - offset：頂部固定列的高度，捲動定位與「目前區塊」判斷都會扣掉
 * - 點連結後焦點移到該區塊，鍵盤使用者接著 Tab 會從那裡繼續（不是回到目錄）
 * - 目前區塊以 aria-current="location" 標示；網址的 #hash 會同步更新（replaceState，不塞歷史紀錄）
 */
export interface AnchorItem {
    /** '#section-id' */
    href: string;
    title: string;
    children?: AnchorItem[];
}
interface ChptAnchorProps {
    items: AnchorItem[];
    /** 捲動容器（選擇器或元素）；不給時自動偵測 */
    container?: string | HTMLElement;
    /** 頂部保留距離（px） */
    offset?: number;
    /** 目錄上方的小標題 */
    title?: string;
    ariaLabel?: string;
    /** 點擊時更新網址的 hash */
    updateHash?: boolean;
}
declare function bind(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptAnchorProps, {
    refresh: typeof bind;
    active: import("vue").Ref<string, string>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    click: (href: string) => any;
    change: (href: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptAnchorProps> & Readonly<{
    onClick?: ((href: string) => any) | undefined;
    onChange?: ((href: string) => any) | undefined;
}>, {
    title: string;
    offset: number;
    ariaLabel: string;
    container: string | HTMLElement;
    updateHash: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
