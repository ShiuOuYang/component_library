/**
 * parseDuration / formatDuration — 時長的解析與顯示（ChptDurationInput 用，也可單獨使用）
 *
 * 解析接受（大小寫、全形數字與符號都可以）：
 * - 單位組合：`1h30m`、`1h 30m`、`1.5h`、`2d 4h`、`45s`、`1h30`（最後的數字是下一個較小的單位）
 *   語系可以再加別名（例如中文的「1 小時 30 分」）
 * - 時鐘格式：`1:30`（預設是 時:分；clockPair: 'ms' 時是 分:秒）、`1:30:15`（時:分:秒）
 * - 純數字：`90` → 依 numberUnit 解讀（預設分鐘）
 * - ISO 8601：`PT1H30M`、`P1DT2H`
 *
 * 一律以「秒」計算；空字串回傳 null，看不懂回傳 NaN。
 */
export type DurationUnit = 'd' | 'h' | 'min' | 's';
/** 每個單位的秒數 */
export declare const DURATION_SECONDS: Readonly<Record<DurationUnit, number>>;
export interface ParseDurationOptions {
    /** 純數字的單位，預設 'min' */
    numberUnit?: DurationUnit;
    /** 兩段時鐘格式的意思：'hm' = 時:分（預設）；'ms' = 分:秒 */
    clockPair?: 'hm' | 'ms';
    /** 額外的單位別名（例如語系的「小時」「分」） */
    aliases?: Partial<Record<DurationUnit, readonly string[]>>;
}
/** 解析成秒；空白 → null，看不懂 → NaN */
export declare function parseDuration(text: string | null | undefined, options?: ParseDurationOptions): number | null;
export interface FormatDurationOptions {
    /** 'units'：1h 30m（預設）；'clock'：1:30 */
    style?: 'units' | 'clock';
    /** 最大的單位，預設 'h'（26 小時顯示成 26h，不是 1d 2h） */
    largestUnit?: DurationUnit;
    /** 最小的單位，預設 'min'；更小的部分四捨五入 */
    smallestUnit?: DurationUnit;
    /** 單一部分的文字（語系用）；預設 1h / 30m / 15s / 2d */
    part?: (n: number, unit: DurationUnit) => string;
    /** 部分之間的分隔，預設一個空白 */
    separator?: string;
}
/** 依最小單位四捨五入（秒） */
export declare function roundDuration(seconds: number, smallestUnit?: DurationUnit): number;
/** 秒 → 文字；null / NaN → '' */
export declare function formatDuration(seconds: number | null | undefined, options?: FormatDurationOptions): string;
