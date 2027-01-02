import { type ChptLocale } from '../../../shared/locale';
import type { ChartDatum, ChartLayer, ContinuousScaleType, XDomain, XScaleType, YDomain } from '../../types/chart.types';
import { type FacetStat } from './facetHelpers';
/** 連續軸為數值（時間是毫秒），類別軸為類別 */
export type FacetXKey = number | string;
/** 分面裡一條可以讀數的系列；堆疊長條每一段各一條 */
export interface FacetSeries {
    label: string;
    color: string;
    type: ChartLayer['type'];
    side: 'left' | 'right';
    /** 這條系列來自哪個圖層 */
    layer: ChartLayer;
    /** 堆疊長條的段名 */
    seriesKey?: string;
    /** 連續軸由小到大；類別軸依資料順序 */
    xs: FacetXKey[];
    /** 沒有值時為 NaN */
    ys: number[];
    /** 每一點的原始資料（順序與 xs 相同） */
    rows: ChartDatum[];
}
/**
 * 一個分面自己的 X 範圍
 * @description 和 DualAxisComboChart 自己推算的方式一致：類別依出現順序、連續軸有長條時兩端各多半個點距
 */
export declare function facetXDomain(layers: ChartLayer[] | undefined, xScaleType?: XScaleType): XDomain | null;
/**
 * 所有分面共用的 X 範圍（聯集）
 * @returns 每個分面推算出來都一樣時為 null，交給各圖自己算
 */
export declare function sharedXDomain(groups: (ChartLayer[] | undefined)[], xScaleType?: XScaleType): XDomain | null;
/** 某個 X 在不在範圍內 */
export declare function inXDomain(x: FacetXKey, domain: XDomain | null): boolean;
/**
 * 縮放後一側 Y 軸的範圍
 * @description 和被框選的那張圖自己重算的方式一致，其他分面才會一起調整
 * @returns 範圍內沒有資料時為 null（維持全覽的 Y 範圍）
 */
export declare function zoomedYDomain(layers: ChartLayer[] | undefined, side: 'left' | 'right', domain: XDomain, xScaleType?: XScaleType, yScaleType?: ContinuousScaleType): YDomain | null;
/** 一個分面的圖層 → 可以讀數的系列；tooltip: false 的圖層（例如只用來連線的線）不算 */
export declare function facetSeries(layers: ChartLayer[] | undefined, xScaleType?: XScaleType, locale?: ChptLocale): FacetSeries[];
/** 所有分面出現過的 X：連續軸由小到大、類別軸依範圍的順序 */
export declare function facetXKeys(groups: FacetSeries[][], domain: XDomain | null, xScaleType?: XScaleType): FacetXKey[];
/** 相鄰兩點的平均間隔；少於兩點為 0 */
export declare function averageGap(xs: readonly FacetXKey[]): number;
/**
 * 系列在某個 X 的那一點（在 xs 裡的位置）；沒有值時為 -1
 * @description 連續軸取最近的一點，超過平均間隔的一半就視為沒有值（缺了一天時不拿隔天的數字充數）；
 * 同一個 X 有好幾筆時取有值的那一筆
 */
export declare function facetIndexAt(series: FacetSeries, x: FacetXKey): number;
/** 系列在某個 X 的值；沒有值時為 null（取法見 facetIndexAt） */
export declare function facetValueAt(series: FacetSeries, x: FacetXKey): number | null;
/** 平均值照資料的小數位數四捨五入；資料是整數而且平均不到 100 時多留一位 */
export declare function roundLike(value: number, samples: readonly number[]): number;
/** 顯示範圍內的摘要；沒有值時為 null */
export declare function facetSeriesStat(series: FacetSeries, stat: FacetStat, domain?: XDomain | null): number | null;
export interface FacetBeforeAfter {
    /** 事件前的平均；沒有資料時為 null */
    before: number | null;
    /** 事件後的平均（包含事件當下那一點） */
    after: number | null;
    diff: number | null;
    /** 各用了幾點 */
    counts: [number, number];
    /** 用到的第一點與最後一點 */
    from: FacetXKey | null;
    to: FacetXKey | null;
}
/**
 * 事件前後的平均：前後各取最近的 size 點
 * @param others 其他事件的 X；取到前一個或後一個事件就停，不會把別的事件造成的變化算進來
 * @param order 類別軸的類別順序
 */
export declare function facetBeforeAfter(series: FacetSeries, at: FacetXKey, size?: number, others?: readonly FacetXKey[], order?: readonly string[]): FacetBeforeAfter;
