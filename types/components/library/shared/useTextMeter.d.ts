import { type ShallowRef } from 'vue';
/**
 * useTextMeter — 照實際的字型算文字多寬
 *
 * 只畫一部分的列時，每一欄要多寬得看全部的內容：從幾千段文字裡挑出最寬的那一段。
 * 用固定的表估（`textWidth`）挑不準：有些字型的數字不一樣寬，「1」比較窄，兩千個一樣長的批號分不出誰最寬。
 * 一段一段量又太慢。這裡每個字元只量一次記著，再加總：相鄰的字會靠近一點（AV），但挑最寬的夠準。
 *
 * ```ts
 * const meter = useTextMeter(() => list.value)
 * const widest = computed(() => {
 *   const best = meter.value && pickWidest(meter.value)
 *   rows.value.forEach((row) => best?.see(row.name))
 *   return best?.texts() ?? []
 * })
 * ```
 *
 * - 還沒掛上時是 `null`；沒有 canvas 的環境（jsdom）用 `textWidth` 估
 * - 網頁字型晚一點才載好、字的寬度真的變了：換一份新的，用到的 `computed` 跟著重算
 * @internal
 */
/** 這段文字多寬（px） */
export type TextMeter = (text: string, bold?: boolean) => number;
/** 一段文字；粗體的比較寬 */
export interface WideText {
    text: string;
    bold: boolean;
}
/** 留最寬的幾段：算出來的跟畫出來的差一點點，最寬的那一段不一定排第一 */
export declare const WIDEST = 3;
/**
 * 從很多段文字裡挑出最寬的幾段（由寬到窄）。
 *
 * 欄寬自動分配的表格，把它們放在欄名下面撐著（看不見、沒有高度），捲動時欄寬才不會跟著畫出來的列變
 */
export declare function pickWidest(meter: TextMeter): {
    see: (text: string, bold?: boolean) => void;
    texts: () => WideText[];
};
/**
 * 最寬的是第幾個；都沒有寬度時是 -1。
 *
 * 外框的寬度跟著內容走的（彈出的面板、左右捲動的清單），這一個要一直畫著，捲動時才不會忽寬忽窄
 */
export declare function widestAt<T>(list: readonly T[], widthOf: (item: T) => number): number;
/** `el` 的字型、字級就是要量的文字的 */
export declare function useTextMeter(el: () => Element | null | undefined): Readonly<ShallowRef<TextMeter | null>>;
