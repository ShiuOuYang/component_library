/**
 * 溫溼度監控（ChptEnvMonitor）：無塵室、倉庫、冰箱、乾燥箱等多個感測點的即時讀值。
 *
 * 每個感測點有上下限（超出為警報）與預警範圍（接近上下限為預警）；
 * 太久沒有更新視為「斷線」，和超限一樣要有人去看，不能讓畫面停在最後一個正常的數字。
 * 所有函式都是純函式，不改動傳入的資料。
 */
export interface EnvSensor {
    id: string;
    /** 名稱（例如「SMT 線 溫度」） */
    label: string;
    /** 單位（例如 °C、%RH、Pa） */
    unit?: string;
    /** 目前讀值；null 為還沒有資料 */
    value: number | null;
    /** 讀值時間（epoch 毫秒）；沒給時不判斷斷線 */
    updatedAt?: number | null;
    /** 下限：低於此值為警報 */
    min?: number;
    /** 上限：高於此值為警報 */
    max?: number;
    /** 預警下限：低於此值（但未低於 min）為預警 */
    warnMin?: number;
    /** 預警上限：高於此值（但未高於 max）為預警 */
    warnMax?: number;
    /** 最近的讀值（舊到新），畫走勢用 */
    history?: number[];
    /** 小數位數（預設 1） */
    decimals?: number;
    /** 群組（例如區域、房間） */
    group?: string;
}
/** ok 正常、warn 預警、alarm 超限、stale 斷線（太久沒更新）、nodata 沒有資料 */
export type EnvLevel = 'ok' | 'warn' | 'alarm' | 'stale' | 'nodata';
/** 判斷只看讀值與上下限，不看時間 */
export declare function valueLevel(sensor: Pick<EnvSensor, 'min' | 'max' | 'warnMin' | 'warnMax'>, value: number | null | undefined): Exclude<EnvLevel, 'stale'>;
/** 感測點目前的狀態；staleAfter 毫秒沒更新就是斷線（0 不判斷） */
export declare function envLevel(sensor: EnvSensor, now: number, staleAfter?: number): EnvLevel;
/** 需要有人處理的狀態 */
export declare function isEnvAlarm(level: EnvLevel): boolean;
/** 超出上下限多少：正數為高於上限、負數為低於下限、範圍內為 0 */
export declare function envDeviation(sensor: EnvSensor, value?: number | null): number;
/** 依小數位數格式化；null 顯示 '--' */
export declare function formatEnvValue(value: number | null | undefined, decimals?: number): string;
export type EnvSummary = Record<EnvLevel, number>;
export declare function summarizeEnv(sensors: EnvSensor[], now: number, staleAfter?: number): EnvSummary;
/** 嚴重程度排序用：超限 > 斷線 > 預警 > 沒資料 > 正常 */
export declare const ENV_LEVEL_RANK: Record<EnvLevel, number>;
export interface EnvTrendGeometry {
    /** 走勢線的 points（polyline 用）；少於 2 點為空字串 */
    points: string;
    /** 上下限之間（正常範圍）的帶狀區；沒有上下限為 null */
    band: {
        y: number;
        height: number;
    } | null;
    /** 每一點的座標與是否超限 */
    dots: {
        x: number;
        y: number;
        level: Exclude<EnvLevel, 'stale'>;
    }[];
}
/**
 * 走勢圖的座標。縱軸範圍同時包含讀值與上下限，所以上下限線一定看得到，
 * 一眼就知道離界線還有多遠。
 */
export declare function envTrend(sensor: EnvSensor, width: number, height: number, pad?: number): EnvTrendGeometry;
/** 加一筆讀值：更新 value、updatedAt，並把它接到 history 後面（最多保留 keep 筆） */
export declare function pushEnvReading(sensor: EnvSensor, value: number, at: number, keep?: number): EnvSensor;
