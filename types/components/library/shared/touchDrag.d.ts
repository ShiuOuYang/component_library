/** 手指、觸控筆：直接滑會捲動頁面的 */
export declare const isTouch: (event: PointerEvent) => boolean;
export interface TouchHold {
    /**
     * pointerdown 時呼叫。滑鼠回傳 false：現在就能拖。
     * 手指、觸控筆回傳 true：按住一下之後呼叫 lift；還沒拿起來就滑走、或長按打開了選單，呼叫 drop（這次不算）
     */
    press: (event: PointerEvent, lift: () => void, drop: () => void) => boolean;
    /** pointermove 時先問：拿起來了沒 */
    ready: (event: PointerEvent) => boolean;
    /** 不等了，現在就拿起來 */
    lift: () => void;
    /** 放開、取消時呼叫 */
    release: () => void;
}
/**
 * 按住才拖。能拖的元素用 touch-manipulation（照常捲動），並且 select-none（長按才不會選到文字）
 * @param root 元件最外層：觸控開始之前就要有擋得住捲動的監聽，iOS 才會照做
 * @param wait 按住多久（毫秒）
 */
export declare function useTouchHold(root: () => HTMLElement | null, wait?: number): TouchHold;
export interface LongPress {
    /** pointerdown 時呼叫 */
    press: (event: PointerEvent) => void;
    /** contextmenu 時先問：Android 的長按也會送。是手指長按的話這裡就處理好了，回傳 true */
    menu: (event: Event) => boolean;
    /** 長按打開選單之後，放開手指時瀏覽器還可能送一次點擊：不算 */
    late: () => boolean;
}
/** 手指長按：iOS 不會送 contextmenu，要自己算時間 */
export declare function useLongPress(root: () => HTMLElement | null, run: (at: {
    x: number;
    y: number;
    target: Element | null;
}) => void): LongPress;
export interface EdgeScroll {
    /** 拖曳中每次移動時呼叫；捲動之後底下的東西換了位置，會用同一個事件再呼叫一次 again */
    track: <E extends MouseEvent>(event: E, again: (event: E) => void) => void;
    /** 拖到一半資料更新了，底下的東西也換了位置：畫面更新後一樣再呼叫一次 */
    again: () => void;
    /** 放開、取消時呼叫 */
    stop: () => void;
}
export interface EdgeScrollOptions {
    /** 往哪些方向捲；預設上下左右 */
    axes?: Axis[];
    /** 元件的邊緣已經看得到了還要繼續捲嗎；預設不要。能拖到別的元件上時才要 */
    beyond?: () => boolean;
}
type Axis = 'x' | 'y';
/** 這個方向能不能捲：內容比框大，而且不是被鎖住的 */
export declare function canScroll(el: Element, axis: Axis, page: boolean): boolean;
/**
 * 拖到邊緣時自己捲：從游標底下最裡面的捲動區開始找，捲到底了換外面一層（最後是頁面）
 *
 * 手機上看板一次只看得到一欄，清單也比畫面長；沒有這個就拖不到看不見的地方。
 */
export declare function useEdgeScroll(root: () => HTMLElement | null, { axes, beyond }?: EdgeScrollOptions): EdgeScroll;
export {};
