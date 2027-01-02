import { type Ref } from 'vue';
/**
 * useNfcReader — 刷 NFC 卡（Web NFC）
 *
 * Android 平板的 Chrome 可以直接讀 NFC：員工證、物料卡、設備標籤（NTAG）。
 * - 讀到的卡號（UID）整理成大寫十六進位（`id`），另外有 `nfcSerialToDecimal()` 轉成門禁系統常見的十進位卡號
 * - NDEF 文字、網址紀錄解碼成 `text`（例如標籤裡寫了料號或設備編號）
 * - `start()` 第一次要在使用者點擊時呼叫（瀏覽器會問權限）；之後授權記住，可以在載入時呼叫
 * - `write(text)` 寫入文字紀錄（製作設備標籤）
 *
 * 只有 Android 的 Chrome（https）支援；iPhone、桌機 `isSupported` 為 false，請改用掃描槍或手動輸入。
 * 沒有實體卡片時用 `createSimulatedNfcReader()` 開發、測試、展示。
 */
export interface NfcRecord {
    /** text、url、mime、unknown… */
    type: string;
    /** 文字、網址、JSON 等可解成文字的內容 */
    text?: string;
    mediaType?: string;
    lang?: string;
    /** 原始資料 */
    data?: DataView;
}
export interface NfcReadResult {
    /** 卡號（大寫十六進位，不含分隔號）；有些標籤不提供時為空字串 */
    id: string;
    /** 瀏覽器給的原始卡號（例如 04:a2:3b:…） */
    serialNumber: string;
    records: NfcRecord[];
    /** 第一筆文字（或網址）紀錄；沒有時為空字串 */
    text: string;
    /** 讀到的時間（epoch 毫秒） */
    at: number;
}
export type NfcStatus = 'idle' | 'scanning' | 'error';
/** unsupported 不支援、denied 沒有權限、unavailable NFC 關閉或忙碌、failed 其他錯誤、read 卡片讀取失敗 */
export type NfcErrorKind = 'unsupported' | 'denied' | 'unavailable' | 'failed' | 'read';
export interface NdefRecordLike {
    recordType: string;
    mediaType?: string;
    encoding?: string;
    lang?: string;
    data?: DataView | null;
}
export interface NdefReadingEventLike {
    serialNumber?: string;
    message: {
        records: readonly NdefRecordLike[];
    };
}
export interface NdefReaderLike {
    scan(options?: {
        signal?: AbortSignal;
    }): Promise<void>;
    write?(message: string | {
        records: Array<{
            recordType: string;
            data: string;
            lang?: string;
        }>;
    }, options?: {
        signal?: AbortSignal;
        overwrite?: boolean;
    }): Promise<void>;
    addEventListener(type: 'reading' | 'readingerror', listener: (event: Event) => void): void;
    removeEventListener(type: 'reading' | 'readingerror', listener: (event: Event) => void): void;
}
/** 這個瀏覽器能不能用 Web NFC */
export declare function isNfcSupported(): boolean;
/** 卡號整理成大寫十六進位（去掉 : - 空白） */
export declare function normalizeNfcSerial(serial: string): string;
/**
 * 卡號轉十進位（門禁、考勤系統常印在卡上的號碼）。
 * 很多系統是把 UID 位元組反過來（little-endian）再轉十進位，`reverse` 控制這一點；`bytes` 只取前幾個位元組（常見 4）。
 */
export declare function nfcSerialToDecimal(serial: string, options?: {
    reverse?: boolean;
    bytes?: number;
}): string;
/** NDEF 紀錄解碼（文字、網址、text/* 與 JSON 的 mime 解成文字） */
export declare function decodeNfcRecord(record: NdefRecordLike): NfcRecord;
/** 把讀取事件整理成結果 */
export declare function toNfcResult(event: NdefReadingEventLike, at?: number): NfcReadResult;
export interface UseNfcReaderOptions {
    /** 讀到一張卡 */
    onRead?: (result: NfcReadResult) => void;
    /** 讀取或啟動失敗 */
    onError?: (kind: NfcErrorKind, error: unknown) => void;
    /** 同一張卡在這段時間內重複感應只算一次（毫秒），預設 1500；0 不過濾 */
    dedupeMs?: number;
    /** 替代 NDEFReader（測試、模擬） */
    reader?: NdefReaderLike | null;
}
export interface UseNfcReaderReturn {
    isSupported: boolean;
    status: Readonly<Ref<NfcStatus>>;
    /** 正在等卡片 */
    scanning: Readonly<Ref<boolean>>;
    error: Readonly<Ref<NfcErrorKind | null>>;
    /** 最近一次讀到的卡 */
    last: Readonly<Ref<NfcReadResult | null>>;
    /** 開始讀卡；成功回傳 true */
    start: () => Promise<boolean>;
    /** 停止讀卡 */
    stop: () => void;
    /** 寫入文字紀錄（下一張靠近的卡）；成功回傳 true */
    write: (text: string, options?: {
        lang?: string;
        overwrite?: boolean;
    }) => Promise<boolean>;
}
export declare function useNfcReader(options?: UseNfcReaderOptions): UseNfcReaderReturn;
export interface SimulatedNfcReader extends NdefReaderLike {
    /** 模擬一張卡靠近 */
    tap: (serialNumber: string, text?: string) => void;
    /** 模擬讀取失敗 */
    fail: () => void;
    /** 目前在讀卡 */
    readonly scanning: boolean;
    /** 最近寫入的文字 */
    readonly written: string[];
}
/**
 * 沒有 NFC 時開發、測試、展示用：
 * const sim = createSimulatedNfcReader()
 * useNfcReader({ reader: sim, onRead })
 * sim.tap('04:a2:3b:4c', 'EMP-0042')
 */
export declare function createSimulatedNfcReader(options?: {
    deny?: boolean;
}): SimulatedNfcReader;
