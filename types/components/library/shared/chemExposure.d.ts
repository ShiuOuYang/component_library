/**
 * 化學品暴露評估：把一個班次內各段採樣（濃度 × 分鐘）換算成 8 小時時量平均（TWA = Σ(C × T) ÷ 480），
 * 對照容許濃度（PEL）；15 分鐘以內的短時間採樣另外對照短時間時量平均容許濃度（STEL），任何一筆超過最高容許濃度（Ceiling）即判定超標。
 * 多種化學品有相加效應時，以 Σ(TWA ÷ PEL) 判定，大於 1 即超標。未採樣的時間視為 0。
 */
export interface ChemLimit {
    id: string;
    name: string;
    /** 8 小時時量平均容許濃度 */
    pel: number;
    /** 短時間（15 分鐘）時量平均容許濃度 */
    stel?: number;
    /** 最高容許濃度 */
    ceiling?: number;
    /** 單位，預設 ppm */
    unit?: string;
}
export interface ChemSample {
    id: string;
    chemical: string;
    /** 濃度 */
    conc: number;
    /** 採樣分鐘數 */
    minutes: number;
    at: number;
    by?: string;
}
export type ChemLevel = 'ok' | 'action' | 'over';
export type ChemExposureRejectKind = 'noChemical' | 'noConc' | 'noMinutes' | 'overShift';
export interface ChemResult {
    chemical: ChemLimit;
    /** 已採樣分鐘數 */
    minutes: number;
    /** 8 小時時量平均 */
    twa: number;
    /** TWA ÷ PEL */
    ratio: number;
    /** 15 分鐘以內採樣的最高濃度 */
    peak: number | null;
    stelOver: boolean;
    ceilingOver: boolean;
    level: ChemLevel;
}
/** 行動基準：達容許濃度的一半 */
export declare const CHEM_ACTION_RATIO = 0.5;
/** 短時間採樣的上限分鐘數 */
export declare const CHEM_STEL_MINUTES = 15;
/** 依 TWA ÷ PEL 與 STEL／Ceiling 判斷等級 */
export declare function chemLevel(ratio: number, stelOver?: boolean, ceilingOver?: boolean, actionRatio?: number): ChemLevel;
/** 某化學品的評估結果；沒有採樣時為 null */
export declare function chemResult(limit: ChemLimit, samples: readonly ChemSample[], averaging?: number, actionRatio?: number): ChemResult | null;
/** 相加效應指數 Σ(TWA ÷ PEL) */
export declare function chemMixture(results: readonly ChemResult[]): number;
/** 新增採樣前檢查；某化學品累計分鐘不能超過一個班 */
export declare function checkChemSample(chemical: ChemLimit | undefined, conc: number | null | undefined, minutes: number | null | undefined, samples: readonly ChemSample[], shiftMinutes?: number): ChemExposureRejectKind | null;
/** 下一個採樣編號：CE-年月日-流水號 */
export declare function nextChemId(samples: readonly ChemSample[], at?: number): string;
