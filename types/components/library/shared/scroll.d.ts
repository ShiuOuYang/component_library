/**
 * 捲動相關的小工具（ChptAnchor / ChptBackTop 共用）
 */
export type ScrollTarget = Window | HTMLElement;
/**
 * 元素實際在捲動的祖先。
 * ⚠️ 不能假設是 window：很多後台版面（包含本文檔站）是側欄固定、內容區 overflow-y: auto，
 *    監聽 window 的 scroll 永遠收不到事件。
 */
export declare function scrollParentOf(el: Element | null): ScrollTarget;
/** 字串選擇器 / 元素 / 未指定 → 捲動目標 */
export declare function resolveScrollTarget(target: string | HTMLElement | null | undefined, fallbackFrom?: Element | null): ScrollTarget;
export declare function scrollTopOf(target: ScrollTarget): number;
/** 目標的可視區域上緣（視窗座標） */
export declare function viewportTopOf(target: ScrollTarget): number;
export declare function prefersReducedMotion(): boolean;
export declare function scrollToY(target: ScrollTarget, top: number, smooth?: boolean): void;
/** Window | HTMLElement 的聯集直接呼叫 addEventListener 會對不上多載，統一從 EventTarget 走 */
export declare function onScrollOf(target: ScrollTarget, handler: () => void): () => void;
/**
 * 把焦點移到某個區塊（跳到錨點 / 回到頂端之後，鍵盤與螢幕閱讀器的位置要跟著過去，
 * 否則下一次 Tab 又從原本的連結往下走）。不可聚焦的元素暫時給 tabindex=-1。
 */
export declare function focusWithoutScroll(el: HTMLElement): void;
