/**
 * 紅外線熱影像巡檢：依 NETA MTS 溫差表把熱點分成 4 個優先等級。
 * 參考溫度可取「相同負載的同類元件」或「環境溫度」，兩者的級距不同；可依負載率以 I² 換算到滿載溫升。
 */
export type ThermoComponent = 'breaker' | 'busbar' | 'cable' | 'connection' | 'motor' | 'transformer' | 'other';
export declare const THERMO_COMPONENTS: readonly ThermoComponent[];
/** similar：與同類元件比較；ambient：與環境溫度比較 */
export type ThermoRefKind = 'similar' | 'ambient';
/** 0 表示正常；1 最嚴重（立即處理） */
export type ThermoPriority = 0 | 1 | 2 | 3 | 4;
export interface ThermoPoint {
    id: string;
    name: string;
    component: ThermoComponent;
    /** 位置，例如盤名 */
    location?: string;
    /** 最高容許溫度 °C，量到超過即列為 1 級 */
    maxTemp?: number;
}
export interface ThermoReading {
    /** 熱點溫度 °C */
    hot: number;
    /** 參考溫度 °C */
    ref: number;
    refKind: ThermoRefKind;
    /** 負載率 %（實際電流／額定電流），不給表示不修正 */
    load?: number | null;
}
export interface ThermoEvaluation {
    /** 溫差 °C（四捨五入到 0.1） */
    delta: number;
    /** 換算到滿載的溫差 °C */
    corrected: number;
    priority: ThermoPriority;
    /** 超過最高容許溫度 */
    overMax: boolean;
    /** 負載低於 lowLoad%，換算不可靠 */
    lowLoad: boolean;
}
export interface ThermoFinding extends ThermoEvaluation {
    id: string;
    pointId: string;
    at: number;
    reading: ThermoReading;
    /** 應完成修復的時間；正常為 undefined */
    dueAt?: number;
    resolvedAt?: number;
    note?: string;
    by?: string;
}
/** NETA 級距：溫差「大於」這些值依序為 4、3、2、1 級（similar 沒有 2 級） */
export declare const THERMO_BANDS: Record<ThermoRefKind, readonly [number, number, number | null, number]>;
/** 各等級的修復期限（天）；0 為立即 */
export declare const THERMO_DUE_DAYS: Record<1 | 2 | 3 | 4, number>;
/** 依負載率以 I² 換算到滿載溫升 */
export declare function thermoLoadCorrect(delta: number, load?: number | null): number;
/** 依溫差分級 */
export declare function thermoClassify(delta: number, refKind: ThermoRefKind): ThermoPriority;
export declare function thermoEvaluate(r: ThermoReading, point?: Pick<ThermoPoint, 'maxTemp'>, opts?: {
    lowLoad?: number;
}): ThermoEvaluation;
export type ThermoRejectKind = 'noPoint' | 'noReadings' | 'notFound' | 'resolved';
/** 讀值是否齊全 */
export declare function checkThermoReading(r: {
    hot?: number | null;
    ref?: number | null;
    load?: number | null;
}): 'noReadings' | null;
/** 未修復且有問題的發現，依等級再依期限排序 */
export declare function thermoOpenFindings(findings: readonly ThermoFinding[]): ThermoFinding[];
/** 下一個發現編號：TH-年月日-流水號 */
export declare function nextThermoId(findings: readonly ThermoFinding[], at?: number): string;
