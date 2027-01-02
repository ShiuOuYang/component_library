/**
 * 時間值的共用轉換。
 */
/** 時間值 → epoch ms；無法解析時為 null */
export declare function toTime(v: number | string | Date | null | undefined): number | null;
