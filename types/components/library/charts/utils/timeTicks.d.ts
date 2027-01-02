import type { ChptLocale } from '../../shared/locale';
/**
 * 時間軸刻度的預設文字：24 小時制的時分；整天標月/日，月初標月份，年初標年份
 *
 * d3 的預設是英文 12 小時制（08 AM、Wed 02、September），不會跟著語系換。
 * @param utc 比例尺用 scaleUtc 時為 true
 */
export declare function timeTickFormat(locale: ChptLocale, utc?: boolean): (date: Date) => string;
