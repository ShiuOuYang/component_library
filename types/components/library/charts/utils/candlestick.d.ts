export type CandleDirection = 'up' | 'down' | 'flat';
export type CandleBreach = 'upper' | 'lower' | 'both' | null;
export interface Candle {
    index: number;
    key: string;
    open: number;
    high: number;
    low: number;
    close: number;
    /** 期內筆數（由原始資料彙總時才有） */
    count: number | null;
    /** 收 − 前一期收；第一期為 null */
    change: number | null;
    direction: CandleDirection;
    /** 高點超出上限、低點低於下限 */
    breach: CandleBreach;
    datum: Record<string, any> | null;
}
export interface CandleFields {
    periodField: string;
    openField: string;
    highField: string;
    lowField: string;
    closeField: string;
}
export interface CandleLimits {
    upper?: number | null;
    lower?: number | null;
}
/** 每期一列的資料（已有開高低收）；缺任一值的列略過；高低會擴到包含開收 */
export declare function buildCandles(data: readonly Record<string, any>[], fields: CandleFields, limits?: CandleLimits): Candle[];
/**
 * 由原始量測彙總：依期別分組（照出現順序或 periods），開 = 第一筆、收 = 最後一筆
 * @param periods 期別順序；不給時依出現順序
 */
export declare function candlesFromSeries(data: readonly Record<string, any>[], opts: {
    periodField: string;
    valueField: string;
    periods?: readonly string[];
}, limits?: CandleLimits): Candle[];
/** 收盤的移動平均；前 window − 1 期為 null；window ≤ 1 時全部 null */
export declare function candleMovingAverage(candles: readonly Candle[], window: number): Array<number | null>;
/** 數值軸範圍（含管制界限、目標）；上下各留 5% */
export declare function candleDomain(candles: readonly Candle[], extra?: ReadonlyArray<number | null | undefined>): [number, number];
/** 超出上限、低於下限的期數 */
export declare function candleBreaches(candles: readonly Candle[]): {
    upper: number;
    lower: number;
};
/** 振幅最大的一期 */
export declare function widestCandle(candles: readonly Candle[]): Candle | null;
export interface CandleSpanSummary {
    periods: number;
    open: number;
    close: number;
    /** 最後一期收 − 第一期開 */
    change: number;
    /** 最高、最低所在的期別 */
    highest: Candle;
    lowest: Candle;
    /** 每期振幅（高 − 低）的平均 */
    meanRange: number;
    /** 超出界限的期數 */
    breaches: number;
}
/** 一段期間（含頭尾的索引）的彙總；範圍不成立時為 null */
export declare function candleSpanSummary(candles: readonly Candle[], from: number, to: number): CandleSpanSummary | null;
/** 從 from 往前（−1）或往後（1）找下一個超出界限的期別，到底後從另一端繼續；沒有時為 −1 */
export declare function nextCandleBreach(candles: readonly Candle[], from: number | null, dir: 1 | -1): number;
