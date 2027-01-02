/**
 * 化學品相容存放：放入儲櫃前檢查危害類別相容性、櫃子允許的類別與容量。
 */
export type ChemClass = 'flammable' | 'oxidizer' | 'acid' | 'base' | 'toxic' | 'waterReactive' | 'general';
export declare const CHEM_CLASSES: readonly ChemClass[];
/** 預設不可同櫃的類別組合 */
export declare const DEFAULT_CHEM_INCOMPATIBLE: readonly (readonly [ChemClass, ChemClass])[];
export interface Chemical {
    /** 料號或條碼 */
    id: string;
    name: string;
    classes: ChemClass[];
    /** 每一容器的容量（公升） */
    volume: number;
}
export interface ChemCabinet {
    id: string;
    name: string;
    /** 只允許這些類別；不給表示都可以 */
    allow?: ChemClass[];
    /** 容量上限（公升） */
    capacity: number;
}
export interface ChemStock {
    id: string;
    chemical: string;
    cabinet: string;
    /** 容器數；取出為負數 */
    qty: number;
    at: number;
    by?: string;
}
export interface ChemConflict {
    /** 已在櫃裡的化學品 id */
    chemical: string;
    /** 衝突的類別組合（[新放入的類別, 櫃內的類別]） */
    pair: [ChemClass, ChemClass];
}
export type ChemRejectKind = 'unknownChem' | 'noCabinet' | 'noQty' | 'notAllowed' | 'incompatible' | 'overCapacity' | 'notStored';
export declare function findChemical(catalog: readonly Chemical[], code: string): Chemical | null;
/** 放入這個櫃子會跟哪些已存放的化學品衝突 */
export declare function chemConflicts(chem: Chemical, cabinet: string, stock: readonly ChemStock[], catalog: readonly Chemical[], pairs?: readonly (readonly [ChemClass, ChemClass])[]): ChemConflict[];
/** 櫃子已用的容量（公升） */
export declare function chemCabinetLoad(cabinet: string, stock: readonly ChemStock[], catalog: readonly Chemical[]): number;
/** 放入前檢查 */
export declare function checkChemPlacement(chem: Chemical | null, cabinet: ChemCabinet | null, qty: number | null | undefined, stock: readonly ChemStock[], catalog: readonly Chemical[], pairs?: readonly (readonly [ChemClass, ChemClass])[]): ChemRejectKind | null;
/** 可以放的櫃子；有限定類別的專用櫃排在前面 */
export declare function suggestChemCabinets(chem: Chemical, qty: number, cabinets: readonly ChemCabinet[], stock: readonly ChemStock[], catalog: readonly Chemical[], pairs?: readonly (readonly [ChemClass, ChemClass])[]): string[];
/** 依化學品與櫃子合計目前數量 */
export declare function chemOnHand(stock: readonly ChemStock[], cabinet: string): {
    chemical: string;
    qty: number;
}[];
/** 下一個存放紀錄編號：CS-年月日-流水號 */
export declare function nextChemStockId(stock: readonly ChemStock[], at?: number): string;
/** 取出前檢查 */
export declare function checkChemRemoval(chem: Chemical | null, cabinet: ChemCabinet | null, qty: number | null | undefined, stock: readonly ChemStock[]): ChemRejectKind | null;
