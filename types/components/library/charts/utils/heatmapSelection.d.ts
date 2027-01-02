/** 熱力圖的一格（以 x、y 類別識別），給 v-model:selected 用 */
export interface HeatmapCellRef {
    x: string;
    y: string;
}
/** 選取格子的統計；沒有數值的格子只算進 count，不算進其他統計 */
export interface HeatmapSelectionStats {
    /** 選了幾格 */
    count: number;
    /** 其中有數值的格數 */
    valued: number;
    sum: number;
    mean: number;
    min: number;
    max: number;
}
/** 格子的比對鍵（與類別字串一一對應，不會因為名稱含底線而撞在一起） */
export declare const heatmapCellKey: (x: string, y: string) => string;
/**
 * 統計選取格子的數值
 * @param values 每個選取格子的數值；null 代表那一格沒有資料
 */
export declare function summarizeHeatmapCells(values: Array<number | null>): HeatmapSelectionStats;
