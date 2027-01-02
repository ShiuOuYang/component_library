/**
 * v-stay-in-view — 用 CSS 定位的浮出面板，打開後整塊看得到
 *
 * 下拉選單、確認泡泡、階層選單都是 `absolute` 跟著觸發的按鈕。按鈕在畫面底部、對話框、表格、`overflow-hidden`
 * 的卡片裡時，面板有一截在畫面外、或被外面的框切掉：看不到、點不到，還會讓表格多出一條捲軸。打開後量一次：
 *
 * - CSS 寫的那一邊放不下就換到對面；兩邊都放不下就放大的那一邊，縮矮一點自己捲
 * - 左右超出畫面就往回移；比畫面還寬時靠左，看得到開頭
 * - 外面的框會切掉、或是被別的格子蓋住：改由瀏覽器畫在最上層（見 topLayer.ts），跟著觸發的按鈕走。
 *   舊瀏覽器（Chrome 109、Safari 16 …）沒有最上層，改用 `position: fixed`，一樣切不到
 * - 手機打字時鍵盤蓋住清單：先捲上來，輸入框也留著；還是放不下才縮矮
 *
 * ```vue
 * <div class="relative">
 *   <button type="button">…</button>
 *   <div v-if="open" v-stay-in-view class="absolute left-0 top-full z-dropdown mt-1 …">…</div>
 * </div>
 * ```
 *
 * - 位置照樣用 class 寫（`top-full mt-1`、`right-0`、`left-1/2 -translate-x-1/2`），那是第一選擇；外面要有一層 `relative`
 * - 寬度寫 `w-full` 的加 `.full`；`v-show` 的寫在 `v-show` 後面
 * - 面板裡還有自己捲的一塊時，面板用 `flex flex-col`、那一塊加 `min-h-0`，縮矮時才會是它在捲。
 *   隔了一層的（ChptPopover 的內容），中間那一層加 `data-fill`
 * - 面板的 `:style` 不要寫位置與高度，會被蓋掉
 */
import type { Directive } from 'vue';
export declare const vStayInView: Directive<HTMLElement, void, 'full'>;
