/**
 * PieChart 的純函式：整理扇形、指定顏色
 */
/** 整理後的一個扇形 */
export interface PieSlice {
    key: string;
    label: string;
    value: number;
    /** 原始資料；「其他」為 null */
    datum: Record<string, any> | null;
    isOthers: boolean;
    /** 併進「其他」的原始資料 */
    members: Record<string, any>[];
    /** 類別色的序號（依資料順序；「其他」為 -1） */
    colorIndex: number;
}
export interface PieOptions {
    labelField: string;
    valueField: string;
    keyField: string;
    keyFn: ((datum: Record<string, any>, index: number) => string) | null;
    /** 最多幾塊（含「其他」）；超過時最小的幾塊併成「其他」 */
    maxSlices: number;
    othersLabel: string;
    sort: 'desc' | 'none';
}
/**
 * 整理扇形。
 *
 * - 數值不是正數的略過（扇形沒有負的或零的面積），回傳 skipped
 * - 超過 maxSlices 時，最小的幾塊併成「其他」（放最後）
 * - 🔧 顏色依「資料順序」指定，不依大小排名：數值變了、排名換了，同一個項目還是同一個顏色
 */
export declare function preparePie(rows: Record<string, any>[], o: PieOptions): {
    slices: PieSlice[];
    skipped: number;
};
