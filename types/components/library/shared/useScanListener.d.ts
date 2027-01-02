import { type MaybeRefOrGetter, type Ref } from 'vue';
/**
 * useScanListener — 全頁接收掃描槍輸入
 *
 * 掃描槍（鍵盤楔）對電腦來說就是鍵盤。看板、領料站、出貨檢查這類頁面常常沒有輸入框，
 * 或焦點停在別的按鈕上：作業員拿起槍就掃，頁面要收得到。
 *
 * - 焦點不在可輸入的欄位時，把快速連續的按鍵收集起來；按 Enter / Tab 時依按鍵速度判斷是不是掃描槍
 *   （人手打的不會被誤判成掃描，Enter 也照常作用）
 * - 有些掃描槍設定成不送 Enter：給 endTimeout，最後一個字之後停頓這麼久就結算
 * - prefix / suffix：去掉掃描槍設定的前後綴；requirePrefix 時只接受有前綴的（辨識「這是掃描槍」最可靠的方法）
 * - pattern：格式不符的不算（例如只收工單號 /^WO-\d+$/）
 * - 判定為掃描時，結尾的 Enter / Tab 會被攔下（不會送出表單、焦點不會跳走）
 * - 輸入法組字中的按鍵不理會
 *
 * ChptScanInput 的 captureGlobal 也是用這個做的；要「掃描結果顯示在欄位裡、有驗證與歷史紀錄」請用 ChptScanInput。
 */
export interface ScanListenerResult {
    /** 條碼內容（已去掉前後綴） */
    code: string;
    /** 原始內容 */
    raw: string;
    /** 收到的時間（epoch ms） */
    at: number;
}
export interface UseScanListenerOptions {
    /** 收到一筆掃描 */
    onScan: (code: string, result: ScanListenerResult) => void;
    /** 是否啟用（預設 true） */
    enabled?: MaybeRefOrGetter<boolean | undefined>;
    /** 監聽的對象，預設 document */
    target?: MaybeRefOrGetter<EventTarget | null | undefined>;
    /** 平均按鍵間隔不超過幾 ms 才算掃描槍，預設 40 */
    maxInterval?: MaybeRefOrGetter<number | undefined>;
    /** 最短長度（含前後綴），預設 3 */
    minLength?: MaybeRefOrGetter<number | undefined>;
    /** 結尾鍵，預設 ['Enter', 'Tab'] */
    submitKeys?: MaybeRefOrGetter<readonly string[] | undefined>;
    /** 不送結尾鍵的掃描槍：停頓多久（ms）就結算；0 表示只看結尾鍵（預設） */
    endTimeout?: MaybeRefOrGetter<number | undefined>;
    prefix?: MaybeRefOrGetter<string | undefined>;
    suffix?: MaybeRefOrGetter<string | undefined>;
    /** 只接受有 prefix 的掃描 */
    requirePrefix?: MaybeRefOrGetter<boolean | undefined>;
    /** 去掉前後綴之後要符合的格式 */
    pattern?: MaybeRefOrGetter<RegExp | undefined>;
    /** 焦點在輸入框時也收（只觀察，不攔結尾鍵）；預設 false */
    includeEditable?: MaybeRefOrGetter<boolean | undefined>;
    /** 額外排除某些按鍵事件（例如元件自己的輸入框） */
    ignore?: (event: KeyboardEvent) => boolean;
}
export interface UseScanListenerReturn {
    /** 最近一筆 */
    last: Readonly<Ref<ScanListenerResult | null>>;
    /** 停止監聽（scope 結束時自動呼叫） */
    stop: () => void;
}
/** 去掉前後綴並檢查；不符合時回傳 null */
export declare function normalizeScan(raw: string, rules?: {
    prefix?: string;
    suffix?: string;
    requirePrefix?: boolean;
    pattern?: RegExp;
}): string | null;
/** 有人在等掃描嗎：這時候焦點不能停在輸入框裡，不然掃描會打進去 */
export declare const isListeningForScans: () => boolean;
export declare function useScanListener(options: UseScanListenerOptions): UseScanListenerReturn;
