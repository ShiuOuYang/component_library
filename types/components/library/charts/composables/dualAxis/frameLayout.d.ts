import type { ChptLocale } from '../../../shared/locale';
import type { XScale, YScale } from '../../types/chart.types';
import type { LegendItem } from './types';
/** 圖例文字大小（text-sm） */
export declare const LEGEND_FONT = 14;
/** 標題文字大小（text-xl） */
export declare const TITLE_FONT = 20;
/** 圖例一列的高度 */
export declare const LEGEND_ROW = 20;
/** 圖例可以點、而且是用手指點時的列高：上下兩項才不會按錯 */
export declare const LEGEND_ROW_TOUCH = 24;
/** 圖例色塊佔的寬度（色塊 15 + 間隔 5） */
export declare const LEGEND_SYMBOL = 20;
/** 圖例色塊的高度：最後一列只算到色塊底 */
export declare const LEGEND_BOX = 15;
export interface PlacedLegendItem extends LegendItem {
    /** 相對那一列左緣 */
    x: number;
    /** 放得下的文字（太長時截短） */
    text: string;
}
export interface LegendRow {
    items: PlacedLegendItem[];
    width: number;
}
/**
 * 圖例依文字寬度排成一列或好幾列
 * @description 原本每一項固定 100px：名稱長的疊在一起、短的隔很開，項目多時兩端超出圖外
 */
export declare function layoutLegend(items: readonly LegendItem[], maxWidth: number): LegendRow[];
/** 圖例的高度 */
export declare const legendHeight: (rows: number, rowHeight?: number) => number;
/**
 * 依繪圖區的高度決定 Y 刻度數量。d3 預設約 10 個，不管高度 ——
 * 分面圖裡 100px 高的小圖也塞 10 個，標籤疊成一團。約每 32px 一個
 */
export declare const yTickCountFor: (height: number) => number;
export interface YAxisTicksOptions {
    scaleType?: string;
    /** 資料是不是都是整數；刻度裡有小數時才會問 */
    whole?: () => boolean;
    format?: ((v: number) => string) | null;
}
/** 一側 Y 軸的刻度與寫法 */
export declare function yAxisTicks(ys: YScale, count: number, { scaleType, whole, format }: YAxisTicksOptions): {
    ticks: number[];
    text: (v: number) => string;
};
/** 連續 X 軸刻度的文字：有給格式就用；時間軸用語系的寫法；數值由 d3 依刻度間隔決定小數位 */
export declare function continuousTickText(xs: XScale, count: number, format: ((v: never) => string) | null | undefined, locale: ChptLocale): (v: unknown) => string;
