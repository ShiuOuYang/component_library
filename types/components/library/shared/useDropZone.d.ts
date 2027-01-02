import { type MaybeRefOrGetter, type Ref } from 'vue';
/**
 * useDropZone — 把檔案拖進頁面（或某個區塊）
 *
 * 匯入頁、附件、工單照片：使用者常常直接從檔案總管把檔案拖到「頁面上任何地方」，
 * 沒拖到上傳框就會變成瀏覽器打開那個檔案、離開目前頁面。
 *
 * - target 不給時是整個頁面；給元素時只有拖進那個元素才算
 * - 只理會「檔案」的拖曳（拖文字、拖清單項目排序不會觸發）
 * - dragenter / dragleave 經過子元素時會成對觸發：用計數判斷是不是真的離開
 * - 放開時依 accept / maxSize / maxFiles 分成接受與拒絕（附原因）
 * - 整頁模式時，拖到頁面上沒有接住的地方放開，也不會讓瀏覽器打開檔案
 * - 放在裡面的上傳框已經處理（drop 事件已 preventDefault）時不會重複接收
 */
export type DropRejectReason = 'type' | 'size' | 'count';
export interface DropRejectedFile {
    file: File;
    reason: DropRejectReason;
}
export interface UseDropZoneOptions {
    /** 同 input 的 accept：'.xlsx,.csv'、'image/*' */
    accept?: MaybeRefOrGetter<string | undefined>;
    /** 單檔上限（bytes） */
    maxSize?: MaybeRefOrGetter<number | undefined>;
    /** 一次最多幾個檔案；超過的拒絕（reason: 'count'）。預設不限 */
    maxFiles?: MaybeRefOrGetter<number | undefined>;
    disabled?: MaybeRefOrGetter<boolean | undefined>;
    /** 放開時呼叫（accepted 可能是空陣列：全部被拒） */
    onDrop?: (accepted: File[], rejected: DropRejectedFile[], event: DragEvent) => void;
}
export interface UseDropZoneReturn {
    /** 正拖著檔案經過 target */
    isOver: Readonly<Ref<boolean>>;
    /** 拖曳中的檔案數（瀏覽器在放開前只給數量，不給檔名） */
    dragCount: Readonly<Ref<number>>;
    /** 最近一次放開時接受的檔案 */
    files: Readonly<Ref<File[]>>;
    /** 最近一次放開時拒絕的檔案 */
    rejected: Readonly<Ref<DropRejectedFile[]>>;
}
/** 拖曳的內容包含檔案（不是文字、連結或頁面內的拖曳） */
export declare function hasDraggedFiles(event: DragEvent): boolean;
/** 依條件把檔案分成接受 / 拒絕 */
export declare function filterDroppedFiles(files: readonly File[], rules?: {
    accept?: string;
    maxSize?: number;
    maxFiles?: number;
}): {
    accepted: File[];
    rejected: DropRejectedFile[];
};
/**
 * @param target 接收拖放的元素；不給或為 null 時是整個頁面
 */
export declare function useDropZone(target?: MaybeRefOrGetter<HTMLElement | null | undefined>, options?: UseDropZoneOptions): UseDropZoneReturn;
