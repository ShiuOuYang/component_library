import { type SerialRejectReason } from '../shared/serials';
/**
 * ChptSerialCollector（CHPT 主題） - 序號收集
 *
 * 裝箱、出貨、維修入庫時逐一掃描每台的序號：
 * - 整頁監聽掃描槍（`listen`），也可以手動輸入（`manual`）
 * - 檢查：格式（`pattern`）、這一批重複、自訂規則（`validate`）、後端是否已用過（`exists`，可非同步）
 * - 重複時標出原本那一筆並捲過去；錯誤時大字提示、assertive 報讀
 * - `target` 數量：達到後不再收並送出 `complete`
 * - 每筆可刪除；複製（每行一個）、匯出 CSV（Excel 不會吃掉 0 開頭）、清空（要按兩下）
 * - `v-model` 為序號陣列（依掃描順序），可存起來中斷後接續
 */
interface ChptSerialCollectorProps {
    /** 已收集的序號（依掃描順序） */
    modelValue?: string[];
    /** 目標數量；達到後不再收 */
    target?: number | null;
    /** 格式（整串要符合，整理後比對） */
    pattern?: RegExp | null;
    /** 自訂規則：回傳 true 通過，字串為錯誤訊息 */
    validate?: ((code: string, list: readonly string[]) => true | string) | null;
    /** 後端檢查是否已用過（例如裝進別箱）；回傳 true 表示已存在 */
    exists?: ((code: string) => boolean | Promise<boolean>) | null;
    /** 轉大寫 */
    uppercase?: boolean;
    /** 整頁監聽掃描槍 */
    listen?: boolean;
    /** 顯示手動輸入 */
    manual?: boolean;
    /** 每筆可刪除 */
    removable?: boolean;
    /** 顯示複製、匯出、清空 */
    toolbar?: boolean;
    /** 最新的排在最前面 */
    newestFirst?: boolean;
    /** 匯出檔名（不含副檔名） */
    filename?: string;
    /** 匯出時每列多加的欄位（例如箱號、工單） */
    exportExtra?: Record<string, string>;
    /** 提示音 */
    sound?: boolean;
    /** 標題 */
    label?: string;
    placeholder?: string;
    /** 每筆最小寬度（px） */
    itemWidth?: number;
    disabled?: boolean;
}
/** 加入一筆（掃描、手動、或程式呼叫）；成功回傳 true */
declare function add(raw: string): Promise<boolean>;
/** 刪除一筆（依清單位置） */
declare function remove(index: number): void;
/** 清空 */
declare function clear(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptSerialCollectorProps, {
    add: typeof add;
    remove: typeof remove;
    clear: typeof clear;
    focus: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    clear: () => any;
    add: (code: string) => any;
    "update:modelValue": (list: string[]) => any;
    remove: (code: string, index: number) => any;
    complete: (list: string[]) => any;
    reject: (code: string, reason: SerialRejectReason, message?: string | undefined) => any;
}, string, import("vue").PublicProps, Readonly<ChptSerialCollectorProps> & Readonly<{
    onClear?: (() => any) | undefined;
    onAdd?: ((code: string) => any) | undefined;
    "onUpdate:modelValue"?: ((list: string[]) => any) | undefined;
    onRemove?: ((code: string, index: number) => any) | undefined;
    onComplete?: ((list: string[]) => any) | undefined;
    onReject?: ((code: string, reason: SerialRejectReason, message?: string | undefined) => any) | undefined;
}>, {
    disabled: boolean;
    target: number | null;
    label: string;
    pattern: RegExp | null;
    exists: ((code: string) => boolean | Promise<boolean>) | null;
    toolbar: boolean;
    manual: boolean;
    modelValue: string[];
    placeholder: string;
    validate: ((code: string, list: readonly string[]) => true | string) | null;
    uppercase: boolean;
    filename: string;
    sound: boolean;
    listen: boolean;
    removable: boolean;
    newestFirst: boolean;
    exportExtra: Record<string, string>;
    itemWidth: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
