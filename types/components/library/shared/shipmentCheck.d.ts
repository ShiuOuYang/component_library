/**
 * 出貨點交（ChptShipmentCheck）：依出貨單逐項點交，掃每一箱的標籤累加數量；
 * 料號不在出貨單上、同一箱掃兩次、超過出貨數量都會擋下，全部到齊才算完成。
 *
 * 所有函式都是純函式。
 */
export interface ShipmentLine {
    part: string;
    name?: string;
    /** 出貨數量 */
    qty: number;
    unit?: string;
}
export interface CartonLabel {
    /** 箱號 */
    carton: string;
    part: string;
    qty: number;
}
export interface ShipmentScan {
    id: string;
    carton: string;
    part: string;
    qty: number;
    at: number;
    by?: string;
}
export type ShipmentLineStatus = 'pending' | 'partial' | 'done' | 'over';
export interface ShipmentLineProgress {
    line: ShipmentLine;
    scanned: number;
    cartons: number;
    status: ShipmentLineStatus;
}
export interface ShipmentSummary {
    lines: number;
    doneLines: number;
    required: number;
    scanned: number;
    /** 每一項都剛好到齊 */
    complete: boolean;
}
export type ShipmentRejectKind = 'unreadable' | 'part' | 'duplicate' | 'over';
/** 預設的箱標籤解析：`箱號|料號|數量`（也接受 ; 或逗號）；數量要是正數 */
export declare function parseCartonLabel(code: string): CartonLabel | null;
export declare function shipmentProgress(lines: readonly ShipmentLine[], scans: readonly ShipmentScan[]): ShipmentLineProgress[];
export declare function summarizeShipment(lines: readonly ShipmentLine[], scans: readonly ShipmentScan[]): ShipmentSummary;
/** 掃一箱前的檢查：料號不在出貨單上、箱號已掃過、會超過出貨數量（allowOver 時不擋） */
export declare function checkCarton(lines: readonly ShipmentLine[], scans: readonly ShipmentScan[], label: CartonLabel | null, allowOver?: boolean): ShipmentRejectKind | null;
