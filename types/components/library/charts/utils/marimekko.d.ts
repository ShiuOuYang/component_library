/**
 * 馬賽克圖（MarimekkoChart）的計算
 *
 * 欄寬 = 該欄總量占全部的比例（例如各產線的產量 / 不良數），欄內各段高度 = 該欄內各類別的比例（例如不良類型組成）。
 * 另外算出每一格的 Pearson 殘差 (觀察 − 期望) / √期望：期望 = 欄總量 × 類別總量 ÷ 全部，
 * 殘差大的格子代表「這條線的這種不良比別人多」。
 */
export interface MekkoInput {
    /** 欄（例如產線） */
    x: string | number;
    /** 段（例如不良類型） */
    y: string | number;
    value: number;
}
export interface MekkoCell {
    x: string;
    y: string;
    value: number;
    /** 欄內比例（0～1） */
    share: number;
    /** 占全部的比例 */
    shareTotal: number;
    expected: number;
    /** Pearson 殘差 (觀察 − 期望) / √期望 */
    residual: number;
}
export interface MekkoColumn {
    key: string;
    total: number;
    /** 欄寬比例 */
    share: number;
    cells: MekkoCell[];
}
export interface MekkoData {
    columns: MekkoColumn[];
    /** 段的順序（含「其他」） */
    segments: string[];
    segmentTotals: Map<string, number>;
    total: number;
    /** 被併成「其他」的類別 */
    folded: string[];
}
export interface MekkoOptions {
    /** 欄排序：照輸入 / 總量由大到小 */
    sortColumns?: 'input' | 'total';
    /** 段排序：照輸入 / 總量由大到小 */
    sortSegments?: 'input' | 'total';
    /** 最多幾段，其餘併成 otherLabel（依總量取前幾名） */
    maxSegments?: number;
    otherLabel?: string;
}
export declare function buildMekko(rows: readonly MekkoInput[], o?: MekkoOptions): MekkoData;
export interface MekkoRect {
    cell: MekkoCell;
    col: number;
    seg: number;
    x: number;
    y: number;
    w: number;
    h: number;
}
/** 版面：欄由左到右、段由上到下；欄之間留 gap px */
export declare function mekkoLayout(data: MekkoData, width: number, height: number, gap?: number): {
    rects: MekkoRect[];
    columns: {
        x: number;
        w: number;
    }[];
};
/** 卡方統計量與自由度（看整體組成是否有差異） */
export declare function mekkoChiSquare(data: MekkoData): {
    chi2: number;
    df: number;
};
export interface MekkoProfileRow {
    segment: string;
    value: number;
    /** 欄內比例 */
    share: number;
    /** 該類別占全部的比例 */
    overall: number;
    /** share − overall */
    diff: number;
}
/** 一欄的組成與全部的比較；找不到欄時為 null */
export declare function mekkoColumnProfile(data: MekkoData, column: string): MekkoProfileRow[] | null;
export interface MekkoColumnComparison {
    /** 先選的欄 */
    a: string;
    /** 後選的欄；差 = b − a */
    b: string;
    totalA: number;
    totalB: number;
    rows: {
        segment: string;
        shareA: number;
        shareB: number;
        diff: number;
    }[];
}
/** 兩欄的組成比較（各類別欄內比例的差）；任一欄不存在時為 null */
export declare function compareMekkoColumns(data: MekkoData, a: string, b: string): MekkoColumnComparison | null;
/** |殘差| 最大的幾格（至少 minAbs，由大到小；同值保留原順序） */
export declare function topMekkoResiduals(data: MekkoData, n?: number, minAbs?: number): MekkoCell[];
