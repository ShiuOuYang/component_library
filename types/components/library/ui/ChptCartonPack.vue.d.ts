import { type Carton } from '../shared/cartonPack';
/**
 * ChptCartonPack（CHPT 主題） - 裝箱
 *
 * 包裝站逐一掃描產品序號裝箱：
 * - 一箱裝滿 `capacity` 個自動封箱並送出 `close`（接著列印箱標籤），下一個序號開新箱
 * - 箱號依 `id-pattern` 自動編（{parent} 為 `order-no`，{nnn} 為第幾箱）
 * - 檢查格式（`pattern`）、重複（標出在哪一箱）、`total` 數量到了不再收並送出 `complete`
 * - 尾箱不滿可以按「封箱」；已封的箱可以重開（例如要換一台）、補印標籤
 * - `v-model` 為箱子陣列，可存起來中斷後接續
 */
export type CartonRejectReason = 'empty' | 'pattern' | 'duplicate' | 'complete';
interface ChptCartonPackProps {
    /** 箱子（v-model） */
    modelValue?: Carton[];
    /** 每箱幾個 */
    capacity: number;
    /** 這張單要裝的總數；到了不再收 */
    total?: number | null;
    /** 工單 / 出貨單號（箱號的 {parent}） */
    orderNo?: string;
    /** 箱號格式：{parent} 單號、{n} {nn} {nnn} 第幾箱 */
    idPattern?: string;
    /** 序號格式（整串要符合） */
    pattern?: RegExp | null;
    /** 轉大寫 */
    uppercase?: boolean;
    /** 裝滿自動封箱 */
    autoClose?: boolean;
    /** 數量單位（顯示用） */
    unitLabel?: string;
    /** 整頁監聽掃描槍 */
    listen?: boolean;
    /** 顯示手動輸入 */
    manual?: boolean;
    /** 提示音 */
    sound?: boolean;
    disabled?: boolean;
}
/** 裝一個序號；成功回傳 true */
declare function add(raw: string): boolean;
/** 封目前的箱子（尾箱不滿時） */
declare function closeCurrent(): boolean;
/** 重開已封的箱；目前開著的箱子有東西時不行 */
declare function reopen(id: string): boolean;
/** 從目前的箱子移除序號 */
declare function removeUnit(code: string): boolean;
declare const __VLS_export: import("vue").DefineComponent<ChptCartonPackProps, {
    add: typeof add;
    closeCurrent: typeof closeCurrent;
    reopen: typeof reopen;
    removeUnit: typeof removeUnit;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (carton: Carton) => any;
    print: (carton: Carton) => any;
    add: (code: string, carton: Carton) => any;
    "update:modelValue": (cartons: Carton[]) => any;
    remove: (code: string, carton: Carton) => any;
    complete: (cartons: Carton[]) => any;
    reject: (code: string, reason: CartonRejectReason, carton: Carton | null) => any;
    reopen: (carton: Carton) => any;
}, string, import("vue").PublicProps, Readonly<ChptCartonPackProps> & Readonly<{
    onClose?: ((carton: Carton) => any) | undefined;
    onPrint?: ((carton: Carton) => any) | undefined;
    onAdd?: ((code: string, carton: Carton) => any) | undefined;
    "onUpdate:modelValue"?: ((cartons: Carton[]) => any) | undefined;
    onRemove?: ((code: string, carton: Carton) => any) | undefined;
    onComplete?: ((cartons: Carton[]) => any) | undefined;
    onReject?: ((code: string, reason: CartonRejectReason, carton: Carton | null) => any) | undefined;
    onReopen?: ((carton: Carton) => any) | undefined;
}>, {
    disabled: boolean;
    pattern: RegExp | null;
    total: number | null;
    manual: boolean;
    modelValue: Carton[];
    uppercase: boolean;
    sound: boolean;
    listen: boolean;
    orderNo: string;
    idPattern: string;
    autoClose: boolean;
    unitLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
