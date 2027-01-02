/**
 * useSerialPort - 序列埠（Web Serial API）
 *
 * 電子秤、扭力扳手、量具、PLC、讀卡機常用 RS-232 / USB 虛擬序列埠，一行一筆資料。
 * 這裡處理：要求權限、開啟、逐行讀取、寫入、拔掉再插回自動重新開啟、記住上次授權的埠。
 *
 * const scale = useSerialPort({ baudRate: 9600, onLine: (line) => (weight.value = parseScaleReading(line)) })
 * <button @click="scale.connect()">連接電子秤</button>
 *
 * 注意：
 * - 只有 Chromium 系列（Chrome、Edge）的 https 或 localhost 頁面支援；`isSupported` 為 false 時請改用其他輸入方式
 * - `connect()` 會跳出選擇裝置的視窗，必須在使用者點擊時呼叫；之後授權會被記住，`remember` 讓下次開頁自動開啟
 */
import { type Ref, type ShallowRef } from 'vue';
/** 與 Web Serial 的 SerialPort 相容的最小介面（測試、模擬裝置可自行實作） */
export interface SerialPortLike {
    readonly readable: ReadableStream<Uint8Array> | null;
    readonly writable: WritableStream<Uint8Array> | null;
    open(options: SerialOpenOptions): Promise<void>;
    close(): Promise<void>;
    getInfo?(): {
        usbVendorId?: number;
        usbProductId?: number;
    };
}
export interface SerialOpenOptions {
    baudRate: number;
    dataBits?: 7 | 8;
    stopBits?: 1 | 2;
    parity?: 'none' | 'even' | 'odd';
    flowControl?: 'none' | 'hardware';
    bufferSize?: number;
}
export interface SerialPortFilter {
    usbVendorId?: number;
    usbProductId?: number;
}
/** 與 navigator.serial 相容的最小介面 */
export interface SerialLike {
    requestPort(options?: {
        filters?: SerialPortFilter[];
    }): Promise<SerialPortLike>;
    getPorts(): Promise<SerialPortLike[]>;
    addEventListener?(type: 'connect' | 'disconnect', listener: (event: Event) => void): void;
    removeEventListener?(type: 'connect' | 'disconnect', listener: (event: Event) => void): void;
}
export type SerialStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'error';
export interface UseSerialPortOptions extends Partial<SerialOpenOptions> {
    /** 分行字元（預設 CR、LF 或 CRLF 都算一行結束） */
    delimiter?: string | RegExp;
    /** 收到一行（不含分行字元、去掉前後空白、空行不送） */
    onLine?: (line: string) => void;
    /** 收到原始資料（不分行，二進位協定用） */
    onData?: (chunk: Uint8Array) => void;
    /** 選擇裝置視窗只列出這些 USB 裝置 */
    filters?: SerialPortFilter[];
    /** 開頁時自動開啟上次授權的埠（符合 filters 的第一個；預設 false） */
    remember?: boolean;
    /** 裝置拔掉再插回時自動重新開啟（預設 true） */
    autoReconnect?: boolean;
    /** 文字編碼（預設 utf-8；舊設備可能是 ascii / big5） */
    encoding?: string;
    /** 替代 navigator.serial（測試、模擬裝置） */
    serial?: SerialLike | null;
}
export interface UseSerialPortReturn {
    isSupported: boolean;
    status: Readonly<Ref<SerialStatus>>;
    error: Readonly<Ref<Error | null>>;
    /** 最後一行 */
    lastLine: Readonly<Ref<string | null>>;
    port: Readonly<ShallowRef<SerialPortLike | null>>;
    /** 跳出選擇裝置視窗並開啟（需在使用者點擊時呼叫）；取消時回傳 false */
    connect: () => Promise<boolean>;
    /** 開啟指定的埠（例如 getPorts() 取得的） */
    open: (port: SerialPortLike) => Promise<boolean>;
    /** 關閉；不會自動重新開啟 */
    close: () => Promise<void>;
    /** 寫入文字或位元組（例如送指令給秤要求重量） */
    write: (data: string | Uint8Array) => Promise<void>;
}
/** 依分行字元切出完整的行，回傳 [完整的行, 剩下的不完整部分] */
export declare function splitSerialLines(buffer: string, delimiter?: string | RegExp): [string[], string];
export declare function useSerialPort(options?: UseSerialPortOptions): UseSerialPortReturn;
export interface ScaleReading {
    /** 重量（含正負號） */
    value: number;
    /** 單位（g、kg、lb…）；沒有時為空字串 */
    unit: string;
    /** 穩定（ST）/ 不穩定（US）；看不出來時為 null */
    stable: boolean | null;
    /** 毛重 GS / 淨重 NT；看不出來時為 null */
    kind: 'gross' | 'net' | null;
    /** 原始字串 */
    raw: string;
}
/**
 * 解析常見電子秤的輸出行（A&D、Mettler、CAS 等大多是這幾種寫法）：
 *   'ST,GS,+0012.345 kg'  'US,NT,-  0.50kg'  '   123.4 g'  'S S     12.30 g'
 * 過載（OL）、看不到數字時回傳 null。
 */
export declare function parseScaleReading(line: string): ScaleReading | null;
export interface SimulatedSerialOptions {
    /** 每隔多久送出一行（毫秒，預設 500） */
    interval?: number;
    /** 收到寫入的資料 */
    onWrite?: (text: string) => void;
}
/**
 * 沒有實體設備時開發、測試、展示用：每隔 `interval` 呼叫 `next()` 取得一行送出（自動加 CRLF）。
 * const serial = createSimulatedSerial(() => `ST,GS,+${(1.2 + Math.random() / 100).toFixed(3)} kg`)
 * useSerialPort({ serial, onLine })
 */
export declare function createSimulatedSerial(next: () => string, options?: SimulatedSerialOptions): SerialLike;
