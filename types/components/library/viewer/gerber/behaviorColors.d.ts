/**
 * 行為類型配色
 *
 * 檢視器依「指令行為」上色，而不是依檔案上色：同一個 Gerber 檔裡
 * 填充區域、走線、焊盤要能一眼分辨，這對 EDA 除錯比「每檔一色」有用。
 */
import type { GerberBehavior } from './gerber.types';
export declare const BEHAVIOR_COLORS: Record<GerberBehavior, string>;
/** 繁中名稱；元件裡依語系取 locale.viewer.gerberBehaviors，這裡保留給既有的 import */
export declare const BEHAVIOR_LABELS: Record<GerberBehavior, string>;
/** 圖例用的扁平陣列；型別比在樣板裡遍歷物件好處理 */
export declare const BEHAVIOR_LEGEND: Array<{
    type: GerberBehavior;
    color: string;
    label: string;
}>;
export declare function defaultLayerColor(index: number): string;
