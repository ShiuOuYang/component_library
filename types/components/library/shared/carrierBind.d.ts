/**
 * 載具綁定（ChptCarrierBind）：產品放上治具、托盤或周轉箱時，把序號綁到載具上；
 * 後段站別掃載具就知道上面有哪些產品，下線或清空時解綁。
 *
 * 一個序號同時只能綁在一個載具上；載具有容量上限。所有函式都是純函式。
 */
export interface Carrier {
    /** 載具條碼 */
    id: string;
    label?: string;
    /** 容量；沒給時用元件的 capacity */
    capacity?: number;
}
export interface CarrierBinding {
    id: string;
    carrier: string;
    serial: string;
    at: number;
    /** 解綁時間 */
    unboundAt?: number;
    by?: string;
}
export type BindRejectKind = 'full' | 'duplicate' | 'elsewhere';
/** 載具上目前綁著的序號，先綁的在前 */
export declare function carrierContents(bindings: readonly CarrierBinding[], carrier: string): CarrierBinding[];
/** 序號目前綁在哪個載具；沒有回傳 null */
export declare function carrierOfSerial(bindings: readonly CarrierBinding[], serial: string): CarrierBinding | null;
/** 能不能把序號綁到這個載具；capacity 為 0 表示不限 */
export declare function checkBind(bindings: readonly CarrierBinding[], carrier: string, serial: string, capacity: number): BindRejectKind | null;
/** 解綁：把符合條件的綁定加上 unboundAt，回傳新的陣列與被解綁的紀錄 */
export declare function unbindWhere(bindings: readonly CarrierBinding[], match: (b: CarrierBinding) => boolean, at: number): {
    next: CarrierBinding[];
    removed: CarrierBinding[];
};
export interface CarrierSummary {
    /** 有東西的載具數 */
    carriers: number;
    /** 綁著的序號數 */
    serials: number;
}
export declare function summarizeCarriers(bindings: readonly CarrierBinding[]): CarrierSummary;
