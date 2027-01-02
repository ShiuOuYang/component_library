/**
 * 絕緣電阻量測（IEEE 43）：讀值修正到 40°C、計算極化指數 PI（10 分／1 分）與介質吸收比 DAR（1 分／30 秒），
 * 並與繞組型式對應的最低絕緣電阻比較。
 */
/** random：散繞線圈或 1 kV 以下；form：成型線圈；legacy：舊式繞組（最低值 kV + 1） */
export type WindingType = 'random' | 'form' | 'legacy';
export declare const WINDING_TYPES: readonly WindingType[];
export interface InsulationEquipment {
    id: string;
    name: string;
    /** 額定電壓 V */
    ratedVoltage: number;
    winding: WindingType;
    /** 覆寫最低絕緣電阻 MΩ */
    minIr?: number;
}
export interface InsulationReadings {
    /** 繞組溫度 °C */
    temp: number;
    /** 30 秒讀值 MΩ */
    r30?: number | null;
    /** 1 分鐘讀值 MΩ */
    r1: number;
    /** 10 分鐘讀值 MΩ */
    r10?: number | null;
}
export type InsulationVerdict = 'pass' | 'caution' | 'fail';
export interface InsulationEvaluation {
    /** 修正到 40°C 的 1 分鐘讀值 MΩ（四捨五入到 0.1） */
    r1c: number;
    /** 最低絕緣電阻 MΩ */
    minIr: number;
    /** 極化指數，未量 10 分鐘為 null */
    pi: number | null;
    /** 介質吸收比，未量 30 秒為 null */
    dar: number | null;
    /** 1 分鐘讀值（40°C）超過 5000 MΩ 時 PI 不作判定 */
    piApplicable: boolean;
    /** 與上次相比下降的百分比，沒有上次紀錄為 null */
    drop: number | null;
    verdict: InsulationVerdict;
    /** 判定理由，依嚴重度排序 */
    reasons: InsulationReason[];
}
export type InsulationReason = 'lowIr' | 'lowPi' | 'lowDar' | 'questionableDar' | 'drop' | 'noIndex';
export interface InsulationRecord extends InsulationEvaluation {
    id: string;
    equipmentId: string;
    at: number;
    /** 測試電壓 V */
    testVoltage: number;
    readings: InsulationReadings;
    by?: string;
}
/** 溫度修正係數 Kt：每 10°C 電阻減半，修正到 40°C */
export declare function insulationTempFactor(temp: number): number;
/** 最低絕緣電阻 MΩ */
export declare function insulationMinIr(eq: Pick<InsulationEquipment, 'ratedVoltage' | 'winding' | 'minIr'>): number;
/** 建議測試電壓範圍 [低, 高] V */
export declare function insulationTestVoltage(ratedVoltage: number): [number, number];
/**
 * 判定：40°C 讀值低於最低值或 PI 低於 piMin 為不合格；沒有 PI 時以 DAR 判斷（< 1 不合格、< 1.25 需注意）；
 * 與上次相比下降超過 dropLimit% 需注意。
 */
export declare function insulationEvaluate(r: InsulationReadings, eq: Pick<InsulationEquipment, 'ratedVoltage' | 'winding' | 'minIr'>, opts?: {
    piMin?: number;
    dropLimit?: number;
    previous?: number;
}): InsulationEvaluation;
export type InsulationRejectKind = 'noEquipment' | 'noReadings' | 'badVoltage';
/** 讀值是否可判定：需要溫度與 1 分鐘讀值，30 秒與 10 分鐘可省略但不可為負數 */
export declare function checkInsulationReadings(r: Partial<Record<keyof InsulationReadings, number | null>>): 'noReadings' | null;
/** 每台設備最新一筆紀錄 */
export declare function latestInsulationRecords(records: readonly InsulationRecord[]): Map<string, InsulationRecord>;
/** 下一個紀錄編號：IR-年月日-流水號 */
export declare function nextInsulationId(records: readonly InsulationRecord[], at?: number): string;
