/**
 * 相機用的工具（ChptCameraScanner、ChptPhotoCapture）：能不能用相機、錯誤分類、重複掃描過濾
 *
 * 讀條碼的部分在 codeDetector.ts：那一份需要 jsqr，分開放，只拍照的專案不必安裝
 */
/** 相機開不起來的原因 */
export type CameraErrorKind = 'denied' | 'notFound' | 'inUse' | 'insecure' | 'unsupported' | 'unknown';
/** 這個環境能不能用相機（有 getUserMedia，而且是安全的來源：HTTPS 或 localhost） */
export declare function cameraAvailability(): 'ok' | 'insecure' | 'unsupported';
/** getUserMedia 丟出來的錯誤 → 給使用者看的原因 */
export declare function classifyCameraError(error: unknown): CameraErrorKind;
/**
 * 重複掃描過濾：鏡頭對著同一個碼時每一格都會讀到，同一個內容在 windowMs 內只算一次。
 * 回傳的函式：這次的內容要不要算（true = 新的）。
 */
export declare function createDeduper(windowMs: number, now?: () => number): (text: string) => boolean;
/** 掃到時的提示音（短促的嗶一聲）；不支援 Web Audio 時什麼都不做 */
export declare function beep(): void;
