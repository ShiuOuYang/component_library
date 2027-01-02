/**
 * 跟著按鈕、輸入框的面板放哪裡看得到：`v-stay-in-view` 的計算部分
 *
 * CSS 寫的位置是第一選擇（`top-full mt-1` 就是下方、離 4px）。放不下才換到對面，兩邊都放不下就放大的那一邊、
 * 縮矮一點自己捲；左右超出畫面就往回移。
 * @internal
 */
import type { Box } from './clipBox';
/** 面板在觸發元素的哪一邊 */
export type Side = 'below' | 'above' | 'right' | 'left';
/** 移回來之後離畫面邊緣多遠（px） */
export declare const EDGE = 8;
/** 左右超出畫面時要移多少（px）；沒有超出就是 0 */
export declare function shiftIntoView(left: number, right: number, view: number, gap?: number): number;
/** CSS 把面板擺在哪一邊；疊在一起的（自己寫的位置）沒有 */
export declare function sideOf(anchor: Box, panel: Box): Side | null;
export interface PanelInput {
    /** 觸發元素：面板跟著它 */
    anchor: Box;
    /** 照 CSS 擺的位置與原本的大小（還沒移、還沒縮） */
    panel: Box;
    /** 看得到的範圍 */
    view: Box;
    /** 現在在哪一邊；剛打開時沒有 */
    side?: Side | null;
}
export interface PanelSpot {
    side: Side | null;
    left: number;
    /** 還沒往回移之前的 `left`：觸發元素左右移動時，照這個重算 */
    from: number;
    /** 上緣；`side` 是 above 時是下緣，縮矮、變高時貼著觸發元素的那一邊不動 */
    y: number;
    /** 最高多高 */
    room: number;
}
export declare function placePanel({ anchor, panel, view, side }: PanelInput): PanelSpot;
