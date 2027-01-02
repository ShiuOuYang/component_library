/**
 * 階層分群（樹狀分群圖）計算
 *
 * 每個項目一組數值（例如每台機台的溫度、壓力、Cycle Time、不良率），兩兩算距離，
 * 由下而上把最近的兩群合併，直到剩一群：得到一棵樹。切在某個高度就分成幾群，
 * 用來找「行為相似的機台」「參數相近的批次」。
 */
export type DendroLinkage = 'average' | 'complete' | 'single';
export type DendroMetric = 'euclidean' | 'correlation';
export interface DendroNode {
    /** 葉節點是項目的 key；合併節點是 `n0`、`n1`… */
    id: string;
    /** 合併時的距離；葉節點為 0 */
    height: number;
    children: DendroNode[];
    /** 底下所有葉節點的 key（依畫面順序） */
    members: string[];
    /** 葉節點在 items 裡的位置；合併節點為 -1 */
    index: number;
}
export interface DendroItem {
    key: string;
    values: Array<number | null>;
}
/** 由資料列取出項目（每列一個項目，fields 為數值欄位） */
export declare function dendroItems(data: readonly Record<string, any>[], labelField: string, fields: readonly string[]): DendroItem[];
/** 每個欄位標準化成平均 0、標準差 1（單位不同的參數才能一起比）；標準差為 0 的欄位全設 0 */
export declare function standardize(items: readonly DendroItem[]): DendroItem[];
/** 兩個項目的距離；只用兩邊都有值的欄位（歐氏距離依欄位數比例放大）；沒有共同欄位時為 NaN */
export declare function itemDistance(a: readonly (number | null)[], b: readonly (number | null)[], metric?: DendroMetric): number;
/**
 * 階層分群（由下而上合併）
 * - average：兩群所有成員距離的平均；complete：最遠的一對；single：最近的一對
 * - 無法算距離（沒有共同欄位）的一對當作最遠
 * @returns 樹根；沒有項目時為 null
 */
export declare function clusterTree(items: readonly DendroItem[], opts?: {
    linkage?: DendroLinkage;
    metric?: DendroMetric;
}): DendroNode | null;
/** 切在某個高度：每個高度不超過 cut 的最大子樹是一群（依畫面順序） */
export declare function cutTree(root: DendroNode | null, cut: number): string[][];
/** 分成 k 群要切在哪個高度（剛好在第 k−1 次合併之下）；k ≤ 1 時回樹高 */
export declare function cutHeightForK(root: DendroNode | null, k: number): number;
/** 所有節點（先根後子） */
export declare function dendroNodes(root: DendroNode | null): DendroNode[];
export interface ClusterProfile {
    /** 第幾群（1 起算） */
    cluster: number;
    size: number;
    /** 各欄位與全部平均差幾個標準差，依差距由大到小 */
    fields: Array<{
        index: number;
        mean: number;
        z: number;
    }>;
}
/** 每一群的特徵：哪些欄位偏高或偏低（items 用原始數值；沒有變異的欄位 z 為 0） */
export declare function clusterProfiles(items: readonly DendroItem[], clusters: readonly (readonly string[])[]): ClusterProfile[];
export interface ClusterQuality {
    /** 平均輪廓係數（−1～1）：越接近 1，群內越像、群間越不像 */
    score: number;
    /** 每個項目的輪廓係數；小於 0 表示比較像別群 */
    byItem: Map<string, number>;
}
/**
 * 分群清楚度（輪廓係數）
 * @description 每個項目比較「與同群的平均距離 a」和「與最近的別群的平均距離 b」：(b − a) / max(a, b)；只有自己一個的群算 0
 * @returns 少於兩群或每個項目自成一群時為 null
 */
export declare function clusterQuality(items: readonly DendroItem[], clusters: readonly (readonly string[])[], metric?: DendroMetric): ClusterQuality | null;
/** 試 2～maxK 群，找清楚度最高的群數；一樣高時取群數少的 */
export declare function bestClusterCount(root: DendroNode | null, items: readonly DendroItem[], metric?: DendroMetric, maxK?: number): {
    k: number;
    score: number;
} | null;
