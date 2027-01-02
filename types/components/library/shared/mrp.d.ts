/**
 * 物料需求計畫（MRP）單一料號的時間分期展開。
 *
 * 每一期：
 *   可用量 = 上期預計在庫 + 本期預計到貨
 *   淨需求 = max(0, 毛需求 + 安全庫存 − 可用量)
 *   有淨需求時依批量規則開計畫訂單，在本期收料；下單期 = 收料期 − 前置時間
 *   預計在庫 = 可用量 + 計畫收料 − 毛需求
 * 下單期落在第一期之前代表已經來不及照正常前置時間下單（要催料或趕工），列為「逾期下單」。
 *
 * 批量規則：
 *   - lfl 逐批（lot for lot）：缺多少開多少
 *   - fixed 固定批量：開批量的整數倍
 *   - min 最小批量：至少 min，超過時進位到 multiple 的倍數
 *   - poq 期間訂購量（periodic order quantity）：一次開足未來 periods 期的需求
 */
export type LotRule = {
    kind: 'lfl';
} | {
    kind: 'fixed';
    qty: number;
} | {
    kind: 'min';
    min: number;
    multiple?: number;
} | {
    kind: 'poq';
    periods: number;
};
export interface MrpInput {
    periods: string[];
    /** 毛需求（依 periods 順序） */
    gross: number[];
    /** 預計到貨（已下單的採購 / 工單） */
    scheduled?: number[];
    /** 期初在庫 */
    onHand: number;
    safetyStock?: number;
    /** 前置時間（期） */
    leadTime: number;
    lotRule?: LotRule;
}
export interface MrpPeriod {
    period: string;
    gross: number;
    scheduled: number;
    /** 期末預計在庫 */
    projected: number;
    net: number;
    plannedReceipt: number;
    plannedRelease: number;
}
export interface MrpAction {
    /** 下單期（可能是負數：在第一期之前） */
    releaseIndex: number;
    receiptIndex: number;
    qty: number;
    /** 下單期已經過了 */
    pastDue: boolean;
}
export interface MrpResult {
    rows: MrpPeriod[];
    actions: MrpAction[];
    /** 逾期下單的總量 */
    pastDueQty: number;
}
export declare function mrpExplode(input: MrpInput): MrpResult;
