/**
 * 瀏覽器的「最上層」（top layer）
 *
 * `popover` 打開的元素、全螢幕的元素、`<dialog>` 都畫在整頁的最上面：外面再多層 `overflow`、`z-index`、`transform`
 * 都切不到、也蓋不到。元素留在原來的地方，焦點、事件、`contains()` 都不變——不像 Teleport 要另外處理。
 *
 * 反過來，沒進最上層的東西 `z-index` 再大也在它後面。所以：
 * - 跟著按鈕的面板用 `v-stay-in-view`，會被切掉時才進來
 * - 放在 `<body>` 最外層的（對話框、訊息、提示）加 `v-top-layer`，已經有東西在最上層時跟著進來
 *
 * 樣式見 styles/library.css 的 `[data-top-layer]`；舊瀏覽器沒有 `showPopover` 時照原來的 `z-index`。
 */
import type { Directive } from 'vue';
export declare const canRaise: () => boolean;
/** 還在最上層：元素在頁面上換位置（表格重新排序）時，瀏覽器會把它收走 */
export declare const isRaised: (el: HTMLElement) => boolean;
/** 放到最上層的最上面；已經在的話移到最上面 */
export declare function raise(el: HTMLElement): boolean;
/** 回到原來的地方 */
export declare function lower(el: HTMLElement): void;
/**
 * 正在收起來（淡出的動畫還沒播完）：馬上就不見，不用為了蓋過它而進來。
 * 最常見的是表格裡的「更多」選單，按下「編輯」時選單正在淡出、對話框正要打開
 */
export declare function leave(el: HTMLElement): void;
/** 進出全螢幕之後：最上層的順序重新排過 */
export declare function renew(): void;
/**
 * v-top-layer — 放在 `<body>` 最外層的浮層，蓋得過已經在最上層的面板
 *
 * ```vue
 * <Teleport :to="target"> <!-- const target = useOverlayTarget() -->
 *   <div v-if="open" v-top-layer class="fixed inset-0 z-modal">…</div>
 * </Teleport>
 * ```
 *
 * 出現時看一次：最上層沒有別的東西就什麼都不做，照 `z-index`。一直留在頁面上的（訊息區）給一個值，
 * 值變了就再看一次；給 `false` 是「現在沒有東西要顯示」，會離開最上層。
 */
export declare const vTopLayer: Directive<HTMLElement, unknown>;
