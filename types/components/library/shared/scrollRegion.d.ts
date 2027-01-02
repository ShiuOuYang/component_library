/**
 * v-scroll-region — 可捲動的區塊
 *
 * 一、鍵盤可及性：表格、固定寬度的圖表在窄螢幕會在自己的框裡左右捲。滑鼠和觸控可以直接捲，
 * 但鍵盤使用者必須能「聚焦」到這個框才能用方向鍵捲（WCAG 2.1.1；axe: scrollable-region-focusable）。
 *
 * 只在內容真的超出時才加上：
 * - tabindex="0"（可用 Tab 聚焦）
 * - role="group" + aria-label（報讀器聚焦時知道這是什麼）
 *   用 group 而不是 region：region 是頁面地標，幾十張表都變地標會塞滿地標清單，
 *   同一頁兩個相同元件也會變成重名地標
 * 不超出時拿掉，寬螢幕不會多一個沒用的 Tab 停靠點。作者自己寫的同名屬性不會被覆蓋。
 *
 * 二、看得出旁邊還有：手機與 macOS 平常不顯示捲軸，內容剛好切在空白處時看不出來可以捲。
 * 框上標 data-more-start / data-more-end（左邊、右邊還有沒看到的），樣式自己寫（圖表的在 styles/charts.css）。
 * 陰影要蓋在內容上面時，在框後面緊接一個寫了 data-scroll-edges 的元素（絕對定位），會自動讓開捲軸。
 * 往右捲之後還有 --scroll-surface：框背後實際看到的底色，固定在左邊的欄位要用它蓋住捲過去的內容。
 *
 * 用法：
 *   <div class="overflow-x-auto" v-scroll-region>…</div>           名稱取內部 <caption> 或第一個 aria-label
 *   <div class="overflow-x-auto" v-scroll-region="t.tableLabel">…</div>
 *   .hint  只做第二件事：裡面自己就能用鍵盤走到每個位置，不用再多一個 Tab 停靠點
 *   .pin   裡面是表格：左右捲動時第一欄固定在左邊（標 data-pin-first）；第一欄超過框的一半時不固定，不然看不到別的。
 *          有底色的列（選取、滑過）要在第一欄寫一樣的底色，不然固定的那一格會變成卡片的底色
 *
 * 聚焦外框樣式請自行加：旁邊有空位的用 focus-visible:ring-2；外面會被裁掉的，在框後面緊接一個
 * <span class="focus-cover" aria-hidden="true" />（外層要有定位）。不要用 ring-inset：
 * 它畫在內容的下面，會被有底色的列、固定的表頭、圖片蓋掉。
 */
import type { Directive } from 'vue';
export declare const vScrollRegion: Directive<HTMLElement, string | undefined, 'hint' | 'pin'>;
