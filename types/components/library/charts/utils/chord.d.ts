/**
 * 和弦圖的資料整理。
 *
 * 一組對象（部門、工站、倉庫）彼此之間的流量：A → B 多少、B → A 多少。
 * 每個對象是外圈的一段弧，長度是它的總量；兩段弧之間的帶子是它們之間的流量。
 * 跟流向圖（Sankey）不同：和弦圖沒有「左到右」的階段，適合「互相往來」的關係，例如部門之間的支援工時、
 * 「發現站 → 責任站」的不良轉嫁、倉庫之間的調撥。
 */
export interface ChordLink {
    source: string;
    target: string;
    value: number | null | undefined;
}
export interface ChordData {
    names: string[];
    /** matrix[i][j] = i → j 的量 */
    matrix: number[][];
}
export interface ChordPartner {
    name: string;
    index: number;
    /** 自己 → 對方 */
    out: number;
    /** 對方 → 自己 */
    in: number;
}
export interface ChordGroupStats {
    name: string;
    index: number;
    /** 流出（不含自己到自己） */
    out: number;
    /** 流入（不含自己到自己） */
    in: number;
    /** 自己到自己 */
    self: number;
    /** 往來對象，依往來總量由大到小 */
    partners: ChordPartner[];
}
/**
 * 連結清單 → 矩陣（同一對的多筆會相加）
 * @param order 對象順序；資料裡沒出現的也會列出（量為 0），沒列到的依出現順序接在後面
 * @param includeSelf 是否保留自己到自己的量
 */
export declare function chordMatrix(links: readonly ChordLink[], o?: {
    order?: readonly string[];
    includeSelf?: boolean;
}): ChordData;
/** 一個對象的流入、流出與往來對象 */
export declare function chordGroupStats(data: ChordData, i: number): ChordGroupStats;
/** 全部流量（含自己到自己） */
export declare function chordTotal(data: ChordData): number;
/** 淨流量：流入 − 流出（正的代表「接收的比送出的多」） */
export declare function chordNet(stats: ChordGroupStats): number;
/** 門檻隱藏的往來：條數與合計量 */
export interface ChordHiddenLinks {
    count: number;
    value: number;
}
/**
 * 小於門檻的往來（跟畫面上的帶子一致）
 * - directed：每個方向各算一條，量小於 minValue 的隱藏
 * - 沒方向：每一對算一條，兩個方向都小於 minValue 才隱藏
 */
export declare function chordLinksBelow(data: ChordData, minValue: number, directed?: boolean): ChordHiddenLinks;
/** 最大的一條往來（門檻滑桿的上限） */
export declare function chordMaxLink(data: ChordData, directed?: boolean): number;
