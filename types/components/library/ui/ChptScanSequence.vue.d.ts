import { type ScanSequenceRejectReason, type ScanSequenceItem, type ScanSequenceRecord } from '../shared/scanSequence';
/**
 * ChptScanSequence（CHPT 主題） - 防錯掃描序列
 *
 * 組裝、包裝、出貨前依清單逐一掃描料件或標籤：掃錯料、順序錯、重複掃都會擋下來並大字提示。
 * - `items` 為清單：`match` 可給字串、正規表示式或函式，`qty` 同一項要掃幾次
 * - `ordered`（預設）必須照順序；關掉時任意順序，只要清單上還沒掃完的都接受
 * - 整頁監聽掃描槍（useScanListener，`listen`），也可以手動輸入（`manual`）
 * - 正確時報讀並可播放提示音（`sound`），錯誤時 assertive 報讀；全部完成送 `complete`，`auto-restart` 幾毫秒後自動清空換下一組
 * - `v-model` 為已掃紀錄（key → 條碼陣列），可存起來中斷後接續
 */
interface ChptScanSequenceProps {
    items: ScanSequenceItem[];
    /** 已掃紀錄（key → 條碼） */
    modelValue?: ScanSequenceRecord;
    /** 必須依清單順序 */
    ordered?: boolean;
    /** 同一個條碼可以掃多次 */
    allowDuplicate?: boolean;
    /** 整頁監聽掃描槍 */
    listen?: boolean;
    /** 顯示手動輸入 */
    manual?: boolean;
    /** 顯示已掃到的條碼 */
    showCodes?: boolean;
    /** 報讀結果 */
    announce?: boolean;
    /** 提示音 */
    sound?: boolean;
    /** 全部完成後多久自動重新開始（毫秒，0 不自動） */
    autoRestart?: number;
    /** 標題（例如工單號） */
    label?: string;
    disabled?: boolean;
}
/** 處理一筆掃描；正確回傳 true */
declare function scan(rawCode: string): boolean;
declare function restart(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptScanSequenceProps, {
    scan: typeof scan;
    restart: typeof restart;
    record: import("vue").Ref<ScanSequenceRecord, ScanSequenceRecord>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    scan: (item: ScanSequenceItem, code: string) => any;
    "update:modelValue": (value: ScanSequenceRecord) => any;
    complete: (record: ScanSequenceRecord) => any;
    reject: (code: string, reason: ScanSequenceRejectReason, expected: ScanSequenceItem | null) => any;
    restart: () => any;
}, string, import("vue").PublicProps, Readonly<ChptScanSequenceProps> & Readonly<{
    onScan?: ((item: ScanSequenceItem, code: string) => any) | undefined;
    "onUpdate:modelValue"?: ((value: ScanSequenceRecord) => any) | undefined;
    onComplete?: ((record: ScanSequenceRecord) => any) | undefined;
    onReject?: ((code: string, reason: ScanSequenceRejectReason, expected: ScanSequenceItem | null) => any) | undefined;
    onRestart?: (() => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    manual: boolean;
    modelValue: ScanSequenceRecord;
    announce: boolean;
    sound: boolean;
    ordered: boolean;
    listen: boolean;
    allowDuplicate: boolean;
    showCodes: boolean;
    autoRestart: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
