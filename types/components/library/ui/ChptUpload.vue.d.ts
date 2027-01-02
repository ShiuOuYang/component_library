/**
 * ChptUpload（CHPT 主題） - 檔案上傳
 *
 * 用途：一般的檔案上傳（附件、圖片、報表）。要把 Excel 讀成資料請用 ChptExcelUploader。
 *
 * v-model 是檔案清單（UploadFile[]），每個檔案有自己的狀態：
 *   ready（選好還沒傳）→ uploading（有進度）→ success / error
 *
 * 上傳方式由呼叫端決定：給 request 函式（拿到 File、進度回呼與 AbortSignal），
 * 元件負責排程、進度、取消與重試；不給 request 就只收集檔案，送出表單時再一起處理。
 *
 * 做了哪些常漏掉的事：
 *   - 選檔前就擋掉格式、大小、數量不符的檔案，並說明原因（role="alert"）
 *     accept 只是檔案對話框的「建議」，使用者可以選「所有檔案」，拖放更是完全不受限
 *   - 上傳中按移除會真的中止請求（AbortSignal），不是只把它從清單拿掉
 *   - 拖放區整塊可點、可用鍵盤開啟；拖曳進出子元素時不會閃爍
 */
export type UploadStatus = 'ready' | 'uploading' | 'success' | 'error';
export interface UploadFile {
    uid: string;
    name: string;
    size: number;
    type: string;
    status: UploadStatus;
    /** 0~100 */
    percent?: number;
    /** 失敗訊息 */
    error?: string;
    /** 伺服器回應（request 的 resolve 值） */
    response?: unknown;
    /** 原始檔案（已上傳過的檔案可以沒有） */
    raw?: File;
    /** 已存在的檔案網址（編輯既有資料時） */
    url?: string;
}
export type UploadRequest = (file: File, options: {
    onProgress: (percent: number) => void;
    signal: AbortSignal;
}) => Promise<unknown>;
interface ChptUploadProps {
    /** v-model：檔案清單 */
    modelValue?: UploadFile[];
    /** 允許的檔案類型（同 input accept：'.xlsx,.csv'、'image/*'） */
    accept?: string;
    /** 可多選 */
    multiple?: boolean;
    /** 單檔大小上限（bytes） */
    maxSize?: number;
    /** 清單最多幾個檔案 */
    maxCount?: number;
    /** 上傳函式；不給就只收集檔案 */
    request?: UploadRequest;
    /** 選好檔案後立即上傳（有 request 時） */
    autoUpload?: boolean;
    /** 拖放區樣式；false 時只有一顆按鈕 */
    drag?: boolean;
    /** 標籤 */
    label?: string;
    /** 按鈕文字（drag=false 時） */
    buttonText?: string;
    /** 補充說明；不給時依 accept / maxSize / maxCount 自動產生 */
    hint?: string;
    disabled?: boolean;
    fullWidth?: boolean;
}
declare function addFiles(list: FileList | File[]): void;
declare const __VLS_export: import("vue").DefineComponent<ChptUploadProps, {
    /** 開啟檔案選擇 */
    open: () => void | undefined;
    /** 上傳所有還沒上傳的檔案（autoUpload=false 時手動觸發）；回傳是否全部成功 */
    submit: () => Promise<boolean>;
    /** 以程式加入檔案（例如從剪貼簿貼上） */
    addFiles: typeof addFiles;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (file: UploadFile, error: unknown) => any;
    success: (file: UploadFile, response: unknown) => any;
    add: (files: UploadFile[]) => any;
    "update:modelValue": (files: UploadFile[]) => any;
    remove: (file: UploadFile) => any;
    reject: (file: File, reason: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptUploadProps> & Readonly<{
    onError?: ((file: UploadFile, error: unknown) => any) | undefined;
    onSuccess?: ((file: UploadFile, response: unknown) => any) | undefined;
    onAdd?: ((files: UploadFile[]) => any) | undefined;
    "onUpdate:modelValue"?: ((files: UploadFile[]) => any) | undefined;
    onRemove?: ((file: UploadFile) => any) | undefined;
    onReject?: ((file: File, reason: string) => any) | undefined;
}>, {
    drag: boolean;
    disabled: boolean;
    label: string;
    fullWidth: boolean;
    modelValue: UploadFile[];
    hint: string;
    multiple: boolean;
    maxCount: number;
    accept: string;
    maxSize: number;
    request: UploadRequest;
    autoUpload: boolean;
    buttonText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
