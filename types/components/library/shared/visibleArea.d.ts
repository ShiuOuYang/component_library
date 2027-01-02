/**
 * 看得到的範圍：螢幕鍵盤打開時，扣掉被它蓋住的部分
 *
 * 手機、平板打字時，鍵盤蓋住畫面的下半部，但 `position: fixed`、`100vh`、`window.innerHeight` 都不會跟著變小
 * （iPhone、iPad 一直是這樣，Android 從 Chrome 108 起也是）：置中的對話框，下半截——多半就是「確定」——在鍵盤後面。
 * 只有 `window.visualViewport` 知道現在看得到哪一塊。
 *
 * - 蓋滿畫面的外層、固定在畫面上的訊息：加 `v-above-keyboard`，鍵盤打開時自動讓開
 * - 自己算位置的（提示框、選單）：上下緣用 `visibleArea()`，不用 `window.innerHeight`
 * - 跟著輸入框的清單：`v-stay-in-view` 會呼叫 `bringAboveKeyboard()` 捲上來
 *
 * 用兩根手指放大時不跟著移動：放大的人自己會移動畫面，浮層跟著跑反而永遠看不到另一邊。
 */
import { type Directive, type Ref } from 'vue';
/** 上下緣跟 `getBoundingClientRect()`、`position: fixed` 用同一個座標 */
interface VisibleArea {
    top: number;
    bottom: number;
    /** 螢幕鍵盤打開著 */
    keyboard: boolean;
}
/** 只剩一小條：固定的標題、按鈕會把內容擠到一格都看不到 */
export declare const isCramped: ({ top, bottom, keyboard }: VisibleArea) => boolean;
export declare function visibleArea(): VisibleArea;
type Watcher = (area: VisibleArea, resized: boolean) => void;
/** 鍵盤打開、收起（`resized`），或是畫面在鍵盤上面移動時呼叫；回傳停止的函式 */
export declare function onVisibleArea(run: Watcher): () => void;
/** 現在看得到的範圍；只有鍵盤打開著的時候才會變 */
export declare function useVisibleArea(): Readonly<Ref<VisibleArea>>;
/**
 * 跟著輸入框的清單被鍵盤蓋住：捲上來，旁邊的輸入框也留在看得到的地方
 *
 * `boxOf`：清單整張攤開時在畫面上的哪裡；已經縮矮、或還沒跟著捲動的，用量的不準
 */
export declare function bringAboveKeyboard(panel: HTMLElement, boxOf?: () => {
    top: number;
    bottom: number;
}): void;
/** 對話框變矮以後，正在打的那一格可能捲到看不到的地方 */
export declare function revealField(box: HTMLElement): void;
/**
 * v-above-keyboard — `position: fixed` 的元素，螢幕鍵盤打開時縮到（移到）鍵盤上面看得到的地方，收起來就還原
 *
 * ```vue
 * <div v-above-keyboard class="fixed inset-0 flex items-center justify-center p-4">
 *   <div class="fixed inset-0 bg-black/50" />
 *   <form class="relative max-h-full overflow-y-auto …">…</form>
 * </div>
 * ```
 *
 * - 用外距讓開：`inset-0` 的變矮，貼在底部的往上移，貼在頂部的跟著看得到的地方走
 * - 遮罩寫 `fixed`（不是 `absolute`），才不會跟著變矮；裡面的面板高度不要超過 100%
 * - 正在打的那一格留在看得到的地方
 */
export declare const vAboveKeyboard: Directive<HTMLElement>;
export {};
