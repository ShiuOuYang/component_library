import { type ComputedRef, type ShallowUnwrapRef } from 'vue';
/**
 * useRowWindow — 清單很長時，只畫看得到的附近那幾十列
 *
 * 展開三千個節點的樹、兩千個選項的選單，每一列都畫出來的話：打開要等一秒多，之後勾一個、按一下方向鍵，
 * 每次都要把三千列重新比一遍。畫面上其實只看得到二十列。
 *
 * ```vue
 * <ul ref="list">
 *   <template v-for="{ key, gap, row, index } in shown.items" :key="key">
 *     <li v-if="gap" v-bind="gap"></li>
 *     <li v-else :data-window-row="shown.long ? index : undefined">{{ row.label }}</li>
 *   </template>
 * </ul>
 *
 * const list = useTemplateRef<HTMLElement>('list')
 * const shown = useRowWindow({ rows: () => rows.value, keyOf: (r) => r.id, box: () => list.value, estimate: () => 32 })
 * ```
 *
 * - 不超過 100 列的照樣全部畫出來，跟沒用一樣
 * - 誰在捲都可以（自己、外面的卡片、整頁）：看的是列在畫面上的位置。看得到的上下各多畫一段，捲快一點也不會露出空白
 * - 每一列不用一樣高：畫出來的量一次，沒畫過的用同一種的平均
 * - 焦點所在的那一列捲遠了也留著，前後各多留幾列，按 Tab 走得下去；`keep` 給的（停著的那一個）也留著
 * - 上面多了幾筆時，正在看的那幾列留在原位
 * - 要用到全部的時候先全部畫出來：列印、瀏覽器的搜尋（Ctrl+F）、全選（Ctrl+A）。`role="listbox"` 的選單自己有搜尋，不用
 * - 量不到高度的環境（jsdom）、外面包了 `<ChptConfigProvider render-all>` 的：一律全部畫出來
 * - 報讀器要知道總共幾項：`shown.long` 時每一列加 `aria-setsize`、`aria-posinset`
 *
 * 每一列要是 `box` 的直接子元素。一排好幾個的格狀排列（CSS grid 的卡片）也可以，一個佔一格就好；一排幾個照算出來的樣式，變寬變窄會跟著變。
 * 欄寬自動分配的表格，每一欄最寬的字要一直在標題裡撐著（見 ChptExcelEditor 的 `widest`），不然欄寬會跟著畫出來的列變。跨列合併的儲存格用 `together`。
 * @internal
 */
export interface RowWindowOptions<T> {
    /** 全部的列 */
    rows: () => readonly T[];
    keyOf: (row: T) => PropertyKey;
    /** 放列的那個元素 */
    box: () => HTMLElement | null | undefined;
    /** 大約多高（px）；同一種列給一樣的數字，量到之後用這一種的平均 */
    estimate: (row: T) => number;
    /** 不管捲到哪裡都要畫出來的是第幾列：`aria-activedescendant` 指到的、按 Tab 要停的 */
    keep?: () => readonly number[];
    /** 現在的排法不能只畫一部分時給 false，全部畫：排不下自己換行的（`flex-wrap`），一排放得下幾個每排都不一樣 */
    when?: () => boolean;
    /** 第 index 列要跟第幾列到第幾列一起畫（跨列合併的儲存格），頭尾都算。各組不能重疊；一排好幾個的不能用 */
    together?: (index: number) => readonly [first: number, last: number];
    /**
     * 畫過的就留著，不拿掉：列裡面放什麼是外面決定的（插槽），打到一半的字、展開的、載好的照片才不會捲走再回來就不見。
     * 全部捲過一遍之後就跟全部畫出來一樣多，每一列要是自己的元件，才不會越捲越慢
     */
    stay?: () => boolean;
    /** 瀏覽器的搜尋（Ctrl+F）要找得到每一列。`role="listbox"` 的當作選單，自己有搜尋、不用；不是選單的給 true */
    find?: boolean;
}
/** 沒畫出來的那一段：一個一樣高的空白 */
export interface WindowGap {
    role: 'presentation';
    'aria-hidden': 'true';
    'data-window-gap': '';
    style: Record<string, string>;
}
export interface WindowItem<T> {
    key: PropertyKey;
    /** 有這個的不是一列，是沒畫出來的那一段：`row` 沒有東西 */
    gap?: WindowGap;
    row: T;
    /** 第幾列 */
    index: number;
}
export interface RowWindow<T> {
    /** 要畫的：列，與沒畫出來的那一段 */
    items: ComputedRef<WindowItem<T>[]>;
    /** 列很多，只畫一部分（每一列要標 `data-window-row`） */
    long: ComputedRef<boolean>;
}
/** 超過這麼多列才只畫一部分 */
export declare const WINDOW_OVER = 100;
export declare function useRowWindow<T>({ rows, keyOf, box, estimate, keep, when, together, stay, find }: RowWindowOptions<T>): ShallowUnwrapRef<RowWindow<T>>;
