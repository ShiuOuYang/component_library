/**
 * 相對時間：「3 分鐘前」「2 小時後」「昨天」
 *
 * - 文字由 Intl.RelativeTimeFormat 依語系產生（zh-TW「3 分鐘前」、en「3 minutes ago」）
 * - 「天」以日曆日計算：早上 9 點看前一天晚上 11 點是「10 小時前」，看前天晚上 11 點是「前天」
 * - useNow()：所有元件共用一個時鐘（30 秒一跳），分頁在背景時不更新、切回來立刻更新
 */
import { type Ref } from 'vue';
export type TimeInput = Date | number | string;
export type RelativeTimeUnit = 'now' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';
export interface RelativeTimeParts {
    unit: RelativeTimeUnit;
    /** 有正負號：負數是過去、正數是未來；now 為 0 */
    value: number;
}
export interface FormatRelativeOptions {
    /** 現在時間（預設 Date.now()） */
    now?: TimeInput;
    /** BCP 47 語系代碼（預設 zh-TW） */
    locale?: string;
    /** auto：「昨天」「明天」；always：「1 天前」 */
    numeric?: 'auto' | 'always';
    /** 相差超過這麼多毫秒改顯示日期；0 或 Infinity 一律顯示相對時間（預設 7 天） */
    maxRelative?: number;
    /** 45 秒內顯示的文字（預設「剛剛」） */
    justNow?: string;
    /** 改顯示日期時的格式 */
    dateFormat?: Intl.DateTimeFormatOptions;
}
export declare const DEFAULT_MAX_RELATIVE: number;
export declare function toTime(t: TimeInput | null | undefined): number;
/**
 * 算出要用哪個單位與數值。
 * 45 秒內 now；45 分鐘內分鐘；22 小時內小時；之後依日曆日：7 天內天、4 週內週、12 個月內月，再久為年。
 */
export declare function relativeParts(value: TimeInput, now?: TimeInput): RelativeTimeParts;
/** 完整日期時間（給 title / 提示用） */
export declare function formatAbsoluteTime(value: TimeInput, locale?: string, options?: Intl.DateTimeFormatOptions): string;
/** 「3 分鐘前」；超過 maxRelative 改顯示日期；時間無效時回傳空字串 */
export declare function formatRelativeTime(value: TimeInput, options?: FormatRelativeOptions): string;
export declare const NOW_INTERVAL = 30000;
/**
 * 共用的「現在時間」（毫秒），30 秒更新一次；畫面上一百個相對時間也只有一個計時器。
 * 在元件 setup / effect scope 裡呼叫，卸載時自動退訂，最後一個退訂時停止計時器。
 */
export declare function useNow(): Readonly<Ref<number>>;
