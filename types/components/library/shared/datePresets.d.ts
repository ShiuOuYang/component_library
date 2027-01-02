/**
 * 日期區間快捷選項（純函式，ChptDatePicker 用，也可以單獨使用）
 *
 * 報表篩選最常點的就是這幾個：今天、本週、近 7 天、本月、上一班…
 * 每個快捷算出 [開始, 結束]：
 *   - 以「日」為單位的區間：開始為當天 00:00:00.000、結束為當天 23:59:59.999（含當天）
 *   - 班別：開始為班別起始時刻、結束為下一班開始前 1ms（夜班跨午夜也正確）
 * 「近 7 天」含今天（今天往前推 6 天），和多數報表系統一致。
 */
export type DatePresetKey = 'today' | 'yesterday' | 'thisWeek' | 'lastWeek' | 'last7Days' | 'last30Days' | 'thisMonth' | 'lastMonth' | 'thisQuarter' | 'thisYear' | 'currentShift' | 'previousShift';
/** 自訂快捷：value 可以是固定區間，或每次點選時才計算的函式 */
export interface CustomDatePreset {
    label: string;
    value: [Date, Date] | ((now: Date) => [Date, Date]);
}
export type DatePreset = DatePresetKey | CustomDatePreset;
/** 班別：name 給畫面顯示，start 為 'HH:mm'；依起始時間排序，最後一班延續到隔天第一班開始 */
export interface ShiftDef {
    name: string;
    start: string;
}
export interface DatePresetOptions {
    /** 一週的第一天（0 = 週日、1 = 週一） */
    weekStart?: number;
    shifts?: ShiftDef[];
}
/** 預設快捷（不含班別；班別要有 shifts 才有意義） */
export declare const DEFAULT_DATE_PRESETS: DatePresetKey[];
/** 兩班制的預設班別 */
export declare const DEFAULT_SHIFTS: ShiftDef[];
/**
 * 某個時刻所在的班別，與它的起訖時間。
 * offset = -1 為上一班、0 為本班。
 */
export declare function shiftRange(now: Date, shifts: ShiftDef[], offset?: number): {
    shift: ShiftDef;
    range: [Date, Date];
};
/** 算出內建快捷的區間 */
export declare function resolveDatePreset(key: DatePresetKey, now?: Date, options?: DatePresetOptions): [Date, Date];
/** 自訂或內建快捷的區間 */
export declare function resolvePresetValue(preset: DatePreset, now?: Date, options?: DatePresetOptions): [Date, Date];
