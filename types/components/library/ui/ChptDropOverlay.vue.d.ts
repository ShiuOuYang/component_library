import { type DropRejectedFile } from '../shared/useDropZone';
/**
 * ChptDropOverlay（CHPT 主題） - 拖放檔案覆蓋層
 *
 * 放在匯入頁、附件頁：使用者把檔案拖進「頁面任何地方」就出現覆蓋層「放開以加入檔案」，
 * 放開時依 accept / maxSize / maxFiles 檢查，送出 drop（接受的）與 reject（被拒的，附原因與訊息）。
 *
 * - 預設整頁；contained 時只蓋住父元素（父元素要 position: relative）
 * - 只理會檔案的拖曳；頁面裡的上傳框（ChptUpload）已經接住的不會重複收到
 * - 拖放只有滑鼠能用：頁面上仍要有「選擇檔案」按鈕給鍵盤與觸控使用者
 */
export interface DropOverlayRejected extends DropRejectedFile {
    /** 給人看的原因（「檔案太大，上限 10 MB」） */
    message: string;
}
interface ChptDropOverlayProps {
    /** 同 input 的 accept：'.xlsx,.csv'、'image/*' */
    accept?: string;
    /** 單檔上限（bytes） */
    maxSize?: number;
    /** 一次最多幾個檔案 */
    maxFiles?: number;
    disabled?: boolean;
    /** 只蓋住父元素（父元素要 position: relative）；預設整頁 */
    contained?: boolean;
    /** 覆蓋層標題；預設「放開以加入檔案」 */
    title?: string;
    /** 覆蓋層說明；預設依 accept / maxSize 產生 */
    hint?: string;
}
declare var __VLS_7: {
    count: number;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_7) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptDropOverlayProps, {
    isOver: Readonly<import("vue").Ref<boolean, boolean>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    drop: (files: File[]) => any;
    reject: (rejected: DropOverlayRejected[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptDropOverlayProps> & Readonly<{
    onDrop?: ((files: File[]) => any) | undefined;
    onReject?: ((rejected: DropOverlayRejected[]) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    hint: string;
    accept: string;
    maxSize: number;
    contained: boolean;
    maxFiles: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
