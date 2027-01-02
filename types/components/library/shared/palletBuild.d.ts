/**
 * palletBuild - 棧板堆疊（ChptPalletBuild 使用，也可在後端做同樣的檢查）
 *
 * 把封好的箱子一箱一箱掃上棧板：每層幾箱、疊幾層；
 * 同一板通常要同訂單、同目的地，有時不能混料號，總重不能超過棧板或貨車限制。
 */
export interface PalletCarton {
    /** 箱號 */
    carton: string;
    /** 訂單 */
    order?: string;
    /** 目的地 / 客戶 */
    dest?: string;
    /** 料號 */
    part?: string;
    /** 箱內數量 */
    qty?: number;
    /** 箱重（kg） */
    weight?: number;
}
export interface PalletRules {
    /** 每層幾箱 */
    perLayer: number;
    /** 疊幾層 */
    layers: number;
    /** 同一板要同訂單 */
    sameOrder?: boolean;
    /** 同一板要同目的地 */
    sameDest?: boolean;
    /** 可以混料號 */
    mixedParts?: boolean;
    /** 總重上限（含棧板重） */
    maxWeight?: number | null;
    /** 棧板本身重量 */
    tare?: number;
}
export type PalletRejectKind = 'duplicate' | 'full' | 'order' | 'dest' | 'part' | 'weight';
export interface PalletSummary {
    count: number;
    capacity: number;
    /** 目前在第幾層（1 起算；滿板時為最上層） */
    layer: number;
    /** 目前這層已放幾箱 */
    inLayer: number;
    full: boolean;
    /** 總重（含棧板） */
    weight: number;
    qty: number;
    /** 各料號箱數與數量 */
    parts: {
        part: string;
        cartons: number;
        qty: number;
    }[];
}
/** 一板可放幾箱 */
export declare function palletCapacity(rules: Pick<PalletRules, 'perLayer' | 'layers'>): number;
/** 依放上去的順序分層（第一層在最前） */
export declare function palletLayers<T>(cartons: readonly T[], perLayer: number): T[][];
/** 總重（含棧板） */
export declare function palletWeight(cartons: readonly PalletCarton[], tare?: number): number;
/** 放上一箱前的檢查；以第一箱的訂單、目的地、料號為準 */
export declare function checkPalletCarton(cartons: readonly PalletCarton[], c: PalletCarton, rules: PalletRules): PalletRejectKind | null;
/** 統計 */
export declare function palletSummary(cartons: readonly PalletCarton[], rules: PalletRules): PalletSummary;
