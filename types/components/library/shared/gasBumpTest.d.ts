/**
 * 氣體偵測器功能測試（bump test）：通入標準氣體，各感測器讀值與標準濃度的偏差在容許範圍內、警報有響才算通過。
 * 每台偵測器在 intervalHours 內要測過一次才能使用，校正逾期則不能使用。
 */
export interface GbSensor {
    /** 例如 O2、LEL、CO、H2S */
    id: string;
    label: string;
    unit: string;
    /** 標準氣體濃度 */
    span: number;
}
export interface GbDetector {
    /** 序號 */
    id: string;
    name: string;
    sensors: GbSensor[];
    /** 下次校正期限 */
    calDueAt?: number;
}
export interface GbRecord {
    id: string;
    at: number;
    detector: string;
    readings: Record<string, number>;
    /** 聲光警報有作動 */
    alarm: boolean;
    pass: boolean;
    /** 偏差超出容許範圍的感測器 */
    failed: string[];
    by?: string;
}
export type GbState = 'ok' | 'due' | 'failed' | 'calDue';
export type GbRejectKind = 'unknownDetector' | 'calDue' | 'incomplete';
export declare function findGbDetector(detectors: readonly GbDetector[], code: string): GbDetector | null;
/** 讀值相對標準濃度的偏差（0.1 = +10%） */
export declare function gbDeviation(span: number, reading: number): number;
/** 判定一次測試；tolerance 為允許的偏差比例 */
export declare function gbEvaluate(detector: GbDetector, readings: Record<string, number>, alarm: boolean, tolerance?: number): {
    pass: boolean;
    failed: string[];
    missing: string[];
};
export declare function lastGbTest(records: readonly GbRecord[], detector: string): GbRecord | null;
/** 偵測器目前能不能用 */
export declare function gbState(detector: GbDetector, records: readonly GbRecord[], now?: number, intervalHours?: number): GbState;
export declare function checkGbTest(detector: GbDetector | null, readings: Record<string, number>, now?: number): GbRejectKind | null;
/** 各狀態台數 */
export declare function gbSummary(detectors: readonly GbDetector[], records: readonly GbRecord[], now?: number, intervalHours?: number): Record<GbState, number>;
/** 下一個測試編號：BT-年月日-流水號 */
export declare function nextGbId(records: readonly GbRecord[], at?: number): string;
