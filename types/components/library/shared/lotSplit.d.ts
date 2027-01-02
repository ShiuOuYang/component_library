/**
 * lotSplit — 拆批數量計算
 *
 * 一批（或一個棧板、一卷料）要拆成幾個子批：依包裝量、依批數平均、手動調整。
 * 所有計算先換成整數（依 decimals 放大）再算，避免 0.1 + 0.2 這種浮點誤差。
 */
export type LotSplitMode = 'remainder-last' | 'remainder-first' | 'even';
/** 依小數位數四捨五入 */
export declare function roundQty(n: number, decimals?: number): number;
/**
 * 依包裝量拆：remainder-last 餘數放最後一批（預設）、remainder-first 放第一批、
 * even 批數不變（總量 ÷ 包裝量無條件進位），但每批盡量平均。
 * maxLots 上限，超過時回傳空陣列。
 */
export declare function splitByPack(total: number, packSize: number, options?: {
    mode?: LotSplitMode;
    decimals?: number;
    maxLots?: number;
}): number[];
/** 平均分成 count 批（除不盡時前面幾批多一個最小單位） */
export declare function splitByCount(total: number, count: number, options?: {
    decimals?: number;
}): number[];
/**
 * 子批號：pattern 裡 {parent} 母批號、{n} 序號、{nn} 兩位數、{nnn} 三位數、{a} 字母（A、B…Z、AA）。
 * 預設 `{parent}-{nn}` → L2412-001-01
 */
export declare function childLotId(parent: string, index: number, pattern?: string): string;
export interface LotSplitCheck {
    /** 子批合計 */
    sum: number;
    /** 還沒分配的數量（負數為分超過） */
    remaining: number;
    /** 數量不是正數的子批（索引） */
    invalid: number[];
    /** 超過 maxQty 的子批（索引） */
    overMax: number[];
    /** 全部合法且合計等於總量（allowPartial 時可小於） */
    ok: boolean;
}
/** 檢查拆批結果 */
export declare function checkLotSplit(total: number, qtys: ReadonlyArray<number | null | undefined>, options?: {
    decimals?: number;
    allowPartial?: boolean;
    maxQty?: number;
}): LotSplitCheck;
