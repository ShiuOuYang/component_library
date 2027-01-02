import { type ScanSource } from '../shared/scanDetector';
import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptScanInput（CHPT 主題） - 條碼掃描輸入
 *
 * 產線的掃描站：掃描槍掃一下就送出、清空、繼續掃下一個，不用碰滑鼠。
 *   - 分辨掃描槍與手打（按鍵速度），可設定不接受手打（allowManual: false）
 *   - 重複條碼：允許 / 警告 / 拒絕（duplicate），可只在一段時間內算重複（duplicateWindow）
 *   - 格式驗證（pattern / validator）、最短長度、統一大小寫（transform）
 *   - 全頁接收（captureGlobal）：焦點不在任何輸入框時，掃描槍的輸入也收得到
 *   - 偵測到中文輸入法時提示切換（輸入法會把掃描槍打的字吃掉，這是掃描站最常見的「掃不進去」）
 *   - 回饋：狀態文字（螢幕閱讀器會念）、可選的嗶聲與震動、最近的掃描紀錄
 */
export type ScanStatus = 'ok' | 'duplicate' | 'rejected';
export type ScanRejectReason = 'manual' | 'tooShort' | 'invalid' | 'duplicate';
export interface ScanResult {
    /** 整理後的條碼（trim、transform 之後） */
    value: string;
    /** 原始輸入 */
    raw: string;
    source: ScanSource;
    /** ok：接受；duplicate：重複但仍接受（duplicate='warn'）；rejected：拒絕 */
    status: ScanStatus;
    /** 拒絕的原因 */
    reason?: ScanRejectReason;
    /** 顯示給操作員的訊息 */
    message: string;
    at: Date;
}
interface HistoryItem extends ScanResult {
    id: number;
}
export interface ChptScanInputProps {
    label?: string;
    placeholder?: string;
    size?: ComponentSize;
    disabled?: boolean;
    fullWidth?: boolean;
    /** 掛載時自動聚焦（掃描站通常要） */
    autofocus?: boolean;
    /** 點到頁面空白處而失去焦點時，自動聚焦回來（掃描站的「誤觸」）；焦點移到其他可操作元素時不搶 */
    keepFocus?: boolean;
    /** 焦點不在任何輸入框時，也接收掃描槍的輸入 */
    captureGlobal?: boolean;
    /** 接受手動輸入（false 時只接受掃描槍） */
    allowManual?: boolean;
    /** 送出的按鍵（掃描槍設定的結尾字元）；Tab 只在有輸入內容時才攔下 */
    submitKeys?: string[];
    /** 平均按鍵間隔不超過這個值（ms）才算掃描槍 */
    scanSpeed?: number;
    /** 條碼最短長度 */
    minLength?: number;
    /** 格式（正規式或字串）；不符合時拒絕 */
    pattern?: RegExp | string | null;
    /** 自訂驗證：通過回傳 true，否則回傳要顯示的訊息 */
    validator?: ((value: string) => true | string) | null;
    /** 去掉前後空白（掃描槍常帶結尾的空白或換行） */
    trim?: boolean;
    /** 統一大小寫或自訂轉換（例如去掉前綴碼） */
    transform?: 'upper' | 'lower' | ((value: string) => string) | null;
    /** 重複條碼：allow 照常接受、warn 接受但提示、reject 拒絕 */
    duplicate?: 'allow' | 'warn' | 'reject';
    /** 多久之內算重複（ms）；0 為整個紀錄期間（直到 clearHistory） */
    duplicateWindow?: number;
    /** 顯示最近的掃描紀錄 */
    showHistory?: boolean;
    maxHistory?: number;
    /** 嗶聲回饋（成功一聲高音、重複一聲中音、失敗兩聲低音；受全站靜音 ChptSoundToggle 控制） */
    sound?: boolean;
    /** 震動回饋（手持裝置） */
    vibrate?: boolean;
    /** 不跳出螢幕鍵盤（手持掃描器、平板） */
    hideKeyboard?: boolean;
    /** 顯示「送出」鈕（觸控裝置手動輸入用） */
    showSubmit?: boolean;
    /** 錯誤訊息（表單驗證用） */
    errorText?: string;
}
declare function clearHistory(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptScanInputProps, {
    focus: () => void | undefined;
    /** 清除紀錄（也重置重複判斷） */
    clearHistory: typeof clearHistory;
    /** 最近的紀錄（最新在前） */
    history: import("vue").ShallowRef<HistoryItem[], HistoryItem[]>;
    /**
     * 以程式送入一筆（例如相機掃碼、RFID 讀卡）；走同樣的驗證、重複判斷與回饋。
     * 回傳結果；空字串回傳 null
     */
    submit: (value: string, source?: ScanSource) => ScanResult | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    scan: (result: ScanResult) => any;
    reject: (result: ScanResult) => any;
    "ime-detected": () => any;
}, string, import("vue").PublicProps, Readonly<ChptScanInputProps> & Readonly<{
    onScan?: ((result: ScanResult) => any) | undefined;
    onReject?: ((result: ScanResult) => any) | undefined;
    "onIme-detected"?: (() => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    pattern: RegExp | string | null;
    duplicate: "allow" | "warn" | "reject";
    size: ComponentSize;
    trim: boolean;
    fullWidth: boolean;
    minLength: number;
    transform: "upper" | "lower" | ((value: string) => string) | null;
    vibrate: boolean;
    placeholder: string;
    errorText: string;
    autofocus: boolean;
    keepFocus: boolean;
    sound: boolean;
    showHistory: boolean;
    captureGlobal: boolean;
    allowManual: boolean;
    submitKeys: string[];
    scanSpeed: number;
    validator: ((value: string) => true | string) | null;
    duplicateWindow: number;
    maxHistory: number;
    hideKeyboard: boolean;
    showSubmit: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
