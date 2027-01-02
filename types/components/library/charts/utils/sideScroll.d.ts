/** 在左右捲得動的框裡，旁邊還有沒看到的 */
export declare const inSideScroll: (el: Element) => boolean;
/** 外面左右捲的框；沒有的話是整個頁面。先遇到會切掉內容的容器時為 null：沒有東西可以捲 */
export declare function sideScroller(el: Element): Element | null;
