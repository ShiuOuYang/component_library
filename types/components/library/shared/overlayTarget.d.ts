/**
 * useOverlayTarget — 對話框、訊息、提示要放在哪裡：平常是 `<body>`，有元素全螢幕時放進那個元素
 *
 * 看板、圖表按「全螢幕」時，瀏覽器只畫那個元素裡面的東西，外面的整個停用：看不到、點不到，也聚焦不了。
 * 對話框放在 `<body>` 就等於沒打開，頁面卻在等它回答，看起來像當掉。
 *
 * ```vue
 * <script setup>
 * const target = useOverlayTarget()
 * </script>
 *
 * <Teleport :to="target">
 *   <div v-if="open" v-top-layer class="fixed inset-0 z-modal">…</div>
 * </Teleport>
 * ```
 *
 * - 沒有全螢幕、整頁全螢幕時是 `'body'`，跟寫死的一樣
 * - 打開之後才進出全螢幕的會跟著搬；焦點、打到一半的字、捲到哪裡都留著
 * - 對話框裡面的圖表全螢幕時，那個對話框留在原地，其他的才放進圖表裡
 * - 影片、圖片、canvas、iframe、SVG 全螢幕時裡面放不了別的東西，照樣放在 `<body>`
 */
import { type Ref } from 'vue';
export type OverlayTarget = HTMLElement | 'body';
/** 搬動 DOM 會讓焦點掉到 `<body>`、捲過的清單回到頂端：先記下來，搬完再放回去 */
export declare function keepPlace(roots: HTMLElement[]): () => void;
/** 全螢幕的元素裡放浮層的那一層；沒有全螢幕（或放不了）時是 null */
export declare function overlayHost(): HTMLElement | null;
/** 給 `<Teleport :to>` */
export declare function useOverlayTarget(): Readonly<Ref<OverlayTarget>>;
