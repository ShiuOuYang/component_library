/**
 * dimWeight - 材積重量測（ChptDimWeight 使用，也可在後端做同樣的計算）
 *
 * 出貨前量箱子的長寬高與實重：材積重 = 長 × 寬 × 高 ÷ 承運商除數，
 * 計費重取實重與材積重較大者再進位；超過承運商的單邊長、周長或重量上限要提醒。
 * 長度以公分、重量以公斤計。
 */
export interface DimCarrier {
    id: string;
    name: string;
    /** 材積除數（cm³/kg），例如快遞 5000、空運 6000 */
    divisor: number;
    /** 計費重進位單位（kg），預設 0.5 */
    roundTo?: number;
    /** 最長邊上限（cm） */
    maxLength?: number;
    /** 長 + 2 × (寬 + 高) 上限（cm） */
    maxGirth?: number;
    /** 單件重量上限（kg） */
    maxWeight?: number;
}
export interface DimSize {
    length: number;
    width: number;
    height: number;
}
export type DimFlag = 'overLength' | 'overGirth' | 'overWeight';
export interface DimPackage extends DimSize {
    /** 箱號／追蹤號 */
    id: string;
    at: number;
    carrier: string;
    /** 實重 */
    weight: number;
    /** 材積重 */
    volumetric: number;
    /** 計費重 */
    chargeable: number;
    flags?: DimFlag[];
    by?: string;
}
export interface DimResult {
    volumetric: number;
    chargeable: number;
    /** 計費重以材積重為準 */
    byVolume: boolean;
    girth: number;
    flags: DimFlag[];
}
export interface DimSummary {
    count: number;
    weight: number;
    volumetric: number;
    chargeable: number;
    /** 超規件數 */
    oversize: number;
}
export type DimRejectKind = 'noId' | 'duplicate' | 'noDims' | 'noWeight' | 'noCarrier';
/** 進位到 step 的倍數（避免浮點誤差多進一格） */
export declare function roundUpTo(n: number, step: number): number;
/** 由長到短排序三邊 */
export declare function sortDims(size: DimSize): [number, number, number];
/** 周長：最長邊 + 2 × (另兩邊) */
export declare function dimGirth(size: DimSize): number;
/** 材積重 */
export declare function volumetricWeight(size: DimSize, divisor: number): number;
/** 算材積重、計費重與超規項目 */
export declare function dimWeight(carrier: DimCarrier, size: DimSize, weight: number): DimResult;
/** 記錄前的檢查 */
export declare function checkDimEntry(packages: readonly DimPackage[], id: string, size: Partial<Record<keyof DimSize, number | null>>, weight: number | null | undefined, carrier?: DimCarrier | null): DimRejectKind | null;
/** 合計 */
export declare function dimSummary(packages: readonly DimPackage[]): DimSummary;
