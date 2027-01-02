import { type CameraErrorKind } from '../shared/cameraScan';
import { type PhotoItem } from '../shared/photoCapture';
/**
 * ChptPhotoCapture（CHPT 主題） - 拍照存證
 *
 * 巡檢異常、不良品、出貨裝箱、設備故障「拍幾張照片附在單據上」。
 * - 相機預覽 + 快門；平板 / 手機預設用後鏡頭，有多顆鏡頭時可切換
 * - 拍下的照片先縮小、壓縮（預設最長邊 1600、JPEG 0.85，約 300 KB），`stamp` 在右下角印上拍攝時間（可加工單號）
 * - 也可以從相簿 / 檔案選（`file-input`）；沒有相機或權限被拒時仍可選檔
 * - `max` 張數上限，到上限自動關閉相機；縮圖點開放大，可刪除
 * - `v-model` 為 PhotoItem[]（blob、url、檔名、尺寸、時間），上傳時用 blob
 * - 分頁切到背景、元件卸載時關閉相機（手機的相機燈不會一直亮著）
 */
export type PhotoCaptureError = CameraErrorKind | 'decode';
interface ChptPhotoCaptureProps {
    /** 照片 */
    modelValue?: PhotoItem[];
    /** 張數上限；0 不限 */
    max?: number;
    /** 開啟相機（v-model:active） */
    active?: boolean;
    /** 優先用哪一顆鏡頭：environment 後鏡頭、user 前鏡頭 */
    facingMode?: 'environment' | 'user';
    /** 最長邊（px），超過才縮小；0 不縮 */
    maxSize?: number;
    /** 0 ~ 1，壓縮品質 */
    quality?: number;
    /** 輸出格式 */
    type?: 'image/jpeg' | 'image/webp' | 'image/png';
    /** 右下角印上拍攝時間 */
    stamp?: boolean;
    /** 接在時間後面的文字（工單號、站別） */
    stampText?: string;
    /** 檔名開頭 */
    namePrefix?: string;
    /** 可以從相簿 / 檔案選擇 */
    fileInput?: boolean;
    /** 相機畫面比例（CSS aspect-ratio） */
    aspectRatio?: string;
    /** 區塊名稱（報讀用） */
    label?: string;
    disabled?: boolean;
}
/** 開啟相機（同步 v-model:active） */
declare function start(): Promise<void>;
/** 關閉相機 */
declare function stop(): void;
/** 拍一張（相機開著時）；回傳新照片，沒拍到時為 null */
declare function capture(): Promise<PhotoItem | null>;
declare function addFiles(files: File[]): Promise<PhotoItem[]>;
/** 清空所有照片（並釋放元件產生的網址） */
declare function clear(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptPhotoCaptureProps, {
    start: typeof start;
    stop: typeof stop;
    capture: typeof capture;
    addFiles: typeof addFiles;
    clear: typeof clear;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (kind: PhotoCaptureError) => any;
    capture: (item: PhotoItem) => any;
    "update:active": (active: boolean) => any;
    "update:modelValue": (items: PhotoItem[]) => any;
    remove: (item: PhotoItem) => any;
}, string, import("vue").PublicProps, Readonly<ChptPhotoCaptureProps> & Readonly<{
    onError?: ((kind: PhotoCaptureError) => any) | undefined;
    onCapture?: ((item: PhotoItem) => any) | undefined;
    "onUpdate:active"?: ((active: boolean) => any) | undefined;
    "onUpdate:modelValue"?: ((items: PhotoItem[]) => any) | undefined;
    onRemove?: ((item: PhotoItem) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    max: number;
    active: boolean;
    quality: number;
    type: "image/jpeg" | "image/webp" | "image/png";
    modelValue: PhotoItem[];
    facingMode: "environment" | "user";
    aspectRatio: string;
    maxSize: number;
    stamp: boolean;
    stampText: string;
    namePrefix: string;
    fileInput: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
