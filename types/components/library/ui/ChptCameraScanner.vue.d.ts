import { type CameraErrorKind } from '../shared/cameraScan';
import { type DetectedCode, type ScanFormat } from '../shared/codeDetector';
/**
 * ChptCameraScanner（CHPT 主題） - 用相機掃 QR Code / 條碼
 *
 * 平板、手機上沒有掃描槍時用鏡頭掃：巡檢、盤點、領料。
 * （有掃描槍的工作站請用 ChptScanInput：掃描槍其實是鍵盤，更快也更準。）
 *
 * - 優先用瀏覽器內建的 BarcodeDetector（QR 與各種一維條碼）；沒有時退回 jsQR（只能讀 QR Code，會提示使用者）
 * - 同一個碼對著鏡頭時不會一直重複觸發（dedupeMs 內只算一次）
 * - 掃到時嗶一聲、震動、畫面閃一下，並以 aria-live 念出內容
 * - 相機權限被拒、找不到相機、被其他程式占用、不是 HTTPS 時各有說明與重試
 * - active=false、元件卸載或分頁切到背景時關閉相機（手機的相機燈不會一直亮著）
 */
interface ChptCameraScannerProps {
    /** 開啟相機（false 時關閉）；continuous=false 掃到一次後會送出 update:active false */
    active?: boolean;
    /** 要讀的格式（BarcodeDetector 的命名） */
    formats?: ScanFormat[];
    /** 優先用哪一顆鏡頭：environment 後鏡頭、user 前鏡頭 */
    facingMode?: 'environment' | 'user';
    /** 連續掃描；false 時掃到一次就停 */
    continuous?: boolean;
    /** 同一個內容在這段時間內只算一次（毫秒） */
    dedupeMs?: number;
    /** 每隔幾毫秒解碼一次 */
    interval?: number;
    /** 掃到時的回饋 */
    feedback?: 'both' | 'beep' | 'vibrate' | 'none';
    /** 畫面比例（CSS aspect-ratio） */
    aspectRatio?: string;
    /** 固定寬度（px）；不給時填滿容器 */
    width?: number;
    /** 顯示對準框 */
    viewfinder?: boolean;
}
/** 由畫面上的按鈕或 ref 開關相機：同步更新 v-model:active */
declare function start(): Promise<void>;
declare function stop(): void;
declare function switchCamera(): Promise<void>;
declare const __VLS_export: import("vue").DefineComponent<ChptCameraScannerProps, {
    start: typeof start;
    stop: typeof stop;
    switchCamera: typeof switchCamera;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (kind: CameraErrorKind) => any;
    scan: (code: DetectedCode) => any;
    ready: (info: {
        native: boolean;
        formats: string[];
    }) => any;
    "update:active": (active: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptCameraScannerProps> & Readonly<{
    onError?: ((kind: CameraErrorKind) => any) | undefined;
    onScan?: ((code: DetectedCode) => any) | undefined;
    onReady?: ((info: {
        native: boolean;
        formats: string[];
    }) => any) | undefined;
    "onUpdate:active"?: ((active: boolean) => any) | undefined;
}>, {
    active: boolean;
    width: number;
    formats: ScanFormat[];
    facingMode: "environment" | "user";
    continuous: boolean;
    dedupeMs: number;
    interval: number;
    feedback: "both" | "beep" | "vibrate" | "none";
    aspectRatio: string;
    viewfinder: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
