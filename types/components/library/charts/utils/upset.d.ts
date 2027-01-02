/**
 * 集合交集圖（UpSetChart）的計算。
 *
 * 資料可以用兩種方式給：
 * - items：每個項目屬於哪些集合（每片板子出現了哪些缺陷）
 * - sets：每個集合有哪些項目（每種缺陷出現在哪些板子）
 *
 * 交集有兩種算法：
 * - exclusive（預設）：剛好是這幾個集合（不含其他）—— 每個項目只算在一個組合裡，加起來等於總數
 * - inclusive：至少有這幾個集合（可以還有其他）—— 例如「有錫橋的板子裡同時有偏移的有幾片」
 */
export interface UpsetItemInput {
    id: string;
    sets: readonly string[];
}
export interface UpsetSetInput {
    name: string;
    items: readonly string[];
}
export interface UpsetSet {
    name: string;
    /** 項目數 */
    size: number;
    /** 原本的順序 */
    index: number;
}
export interface UpsetCombo {
    /** 組合鍵（集合名稱依集合順序以 \u0000 串起來；空組合為空字串） */
    key: string;
    sets: string[];
    degree: number;
    count: number;
    items: string[];
}
export interface UpsetData {
    sets: UpsetSet[];
    /** 每個項目屬於哪些集合 */
    membership: Map<string, Set<string>>;
    total: number;
}
/** 整理輸入：兩種寫法合併；setOrder 為 'size' 時集合依大小（大到小）排 */
export declare function buildUpset(o: {
    items?: readonly UpsetItemInput[];
    sets?: readonly UpsetSetInput[];
    setNames?: readonly string[];
}, setOrder?: 'size' | 'input'): UpsetData;
/** 交集：每個出現過的組合與它的數量 */
export declare function upsetCombos(data: UpsetData, mode?: 'exclusive' | 'inclusive'): UpsetCombo[];
export type UpsetSort = 'count' | 'degree' | 'sets';
/**
 * 排序：count 依數量（大到小，同數量時組合小的在前）、degree 依組合大小（小到大，再依數量）、
 * sets 依集合順序（像二進位：先第一個集合的組合）。
 */
export declare function sortCombos(combos: readonly UpsetCombo[], sort: UpsetSort, sets: readonly UpsetSet[]): UpsetCombo[];
export interface UpsetFilter {
    minCount?: number;
    minDegree?: number;
    maxDegree?: number;
    /** 只留前幾個（排序後） */
    limit?: number;
    /** 含「不屬於任何集合」的組合 */
    includeEmpty?: boolean;
}
/** 篩選；回傳留下的組合與被略過的數量 */
export declare function filterCombos(combos: readonly UpsetCombo[], f?: UpsetFilter): {
    combos: UpsetCombo[];
    hidden: number;
};
/** 集合篩選：每個集合必須包含（include）或排除（exclude），沒列出的不限 */
export type UpsetSetFilter = Record<string, 'include' | 'exclude'>;
/** 一組集合是否符合篩選：包含所有 include、不含任何 exclude */
export declare function matchesSetFilter(sets: readonly string[] | ReadonlySet<string>, f: UpsetSetFilter): boolean;
/** 依集合篩選組合（看組合鍵上的集合） */
export declare function filterCombosBySets(combos: readonly UpsetCombo[], f: UpsetSetFilter): UpsetCombo[];
/** 符合篩選的項目：屬於所有 include 集合、不屬於任何 exclude 集合 */
export declare function upsetFilterItems(data: UpsetData, f: UpsetSetFilter): string[];
/** 切換一個集合的篩選狀態：不限 → 必須包含 → 排除 → 不限 */
export declare function cycleSetFilter(f: UpsetSetFilter, name: string): UpsetSetFilter;
