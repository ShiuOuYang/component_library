/**
 * 照度量測：在區域內以網格多點量測照度（lux），算出平均、最低、最高與均勻度（最低 ÷ 平均），
 * 與作業類別的平均照度與均勻度要求比對。預設類別的數值僅供參考，請依適用法規或公司標準調整。
 */
export interface IlStandard {
    id: string;
    label: string;
    /** 平均照度要求（lux） */
    lux: number;
    /** 均勻度要求（最低 ÷ 平均） */
    uniformity: number;
}
export interface IlStats {
    avg: number;
    min: number;
    max: number;
    /** 最低 ÷ 平均，取兩位小數 */
    uniformity: number;
}
export interface IlResult extends IlStats {
    avgOk: boolean;
    uniformityOk: boolean;
    pass: boolean;
    /** 低於平均照度要求的點（索引） */
    low: number[];
}
export interface IlSurvey {
    id: string;
    at: number;
    area: string;
    standard: string;
    rows: number;
    cols: number;
    values: number[];
    avg: number;
    min: number;
    uniformity: number;
    pass: boolean;
    note?: string;
    by?: string;
}
export type IlRejectKind = 'noArea' | 'noStandard' | 'incomplete';
/** 預設作業類別 id（名稱來自語系 illuminanceSurvey.defaultStandards） */
export declare const DEFAULT_IL_STANDARDS: readonly [{
    readonly id: "storage";
    readonly lux: 150;
    readonly uniformity: 0.4;
}, {
    readonly id: "general";
    readonly lux: 300;
    readonly uniformity: 0.5;
}, {
    readonly id: "fine";
    readonly lux: 500;
    readonly uniformity: 0.6;
}, {
    readonly id: "precision";
    readonly lux: 750;
    readonly uniformity: 0.7;
}, {
    readonly id: "inspection";
    readonly lux: 1000;
    readonly uniformity: 0.7;
}];
export type DefaultIlStandardId = (typeof DEFAULT_IL_STANDARDS)[number]['id'];
/** 統計；沒有有效值時全為 0 */
export declare function ilStats(values: readonly (number | null | undefined)[]): IlStats;
/** 與作業類別比對 */
export declare function ilEvaluate(values: readonly (number | null | undefined)[], std: Pick<IlStandard, 'lux' | 'uniformity'>): IlResult;
/** 記錄前檢查 */
export declare function checkIlSurvey(area: string, std: IlStandard | undefined, values: readonly (number | null | undefined)[]): IlRejectKind | null;
/** 下一個量測編號：IL-年月日-流水號 */
export declare function nextIlId(surveys: readonly IlSurvey[], at?: number): string;
