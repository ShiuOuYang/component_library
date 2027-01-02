/**
 * photoCapture - 拍照存證（ChptPhotoCapture）用的工具：尺寸計算、壓縮、時間浮水印、檔名
 *
 * 手機相機一張動輒 4000 x 3000、5 MB 以上；存證照片縮到最長邊 1600、JPEG 0.85 大約 300 KB，
 * 上傳快、存放也省，細節仍看得清楚。
 */
export interface PhotoItem {
    /** 唯一識別 */
    id: string;
    /** 壓縮後的圖片 */
    blob: Blob;
    /** blob 的網址（URL.createObjectURL），用來顯示；不用時呼叫 releasePhotos 釋放 */
    url: string;
    /** 檔名，例如 photo-20261210-143005-1.jpg */
    name: string;
    width: number;
    height: number;
    /** 位元組 */
    size: number;
    /** 拍攝（選取）時間 */
    takenAt: Date;
    /** camera 由相機拍攝、file 由檔案選取 */
    source: 'camera' | 'file';
}
export interface CompressOptions {
    /** 最長邊（px），超過才縮小；0 不縮 */
    maxSize?: number;
    /** 0 ~ 1，JPEG / WebP 的品質 */
    quality?: number;
    /** 輸出格式 */
    type?: 'image/jpeg' | 'image/webp' | 'image/png';
    /** 右下角浮水印文字（時間、工單號）；空字串不加 */
    stamp?: string;
}
/** 等比例縮到最長邊不超過 maxSize（不放大）；maxSize <= 0 時原尺寸 */
export declare function fitWithin(width: number, height: number, maxSize: number): {
    width: number;
    height: number;
};
/** 浮水印文字：2026-12-10 14:30:05（extra 接在後面，例如工單號） */
export declare function photoStampText(date: Date, extra?: string): string;
/** 檔名：prefix-20261210-143005-1.jpg */
export declare function photoFileName(date: Date, index: number, type?: string, prefix?: string): string;
/** 在畫布右下角畫浮水印（半透明黑底白字，字級依畫面寬度） */
export declare function drawStamp(ctx: CanvasRenderingContext2D, width: number, height: number, text: string): void;
/** canvas.toBlob 的 Promise 版本 */
export declare function canvasToBlob(canvas: HTMLCanvasElement, type?: string, quality?: number): Promise<Blob>;
/** 把影像來源（video 影格、ImageBitmap、img）縮放、加浮水印後輸出成圖片 */
export declare function renderPhoto(source: CanvasImageSource, sourceWidth: number, sourceHeight: number, options?: CompressOptions): Promise<{
    blob: Blob;
    width: number;
    height: number;
}>;
/** 解碼圖片檔（依 EXIF 轉正）→ 縮放、加浮水印後輸出；不是圖片或解不開時丟錯 */
export declare function compressImage(file: Blob, options?: CompressOptions): Promise<{
    blob: Blob;
    width: number;
    height: number;
}>;
/** 釋放照片的 blob 網址（照片從清單移除、或整批上傳完不再顯示時） */
export declare function releasePhotos(items: readonly PhotoItem[]): void;
