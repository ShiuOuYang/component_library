import type { TimeInput } from '../shared/relativeTime';
export interface FileListItem {
    /** 識別值（預設用 name） */
    key?: string | number;
    name: string;
    /** 位元組 */
    size?: number;
    /** MIME（副檔名判斷不出來時才用） */
    type?: string;
    /** 檔案網址：下載、預覽 */
    url?: string;
    /** 縮圖網址（圖片沒給時用 url） */
    thumbnail?: string;
    uploadedBy?: string;
    uploadedAt?: TimeInput;
}
type __VLS_Props = {
    items?: FileListItem[];
    layout?: 'list' | 'grid';
    /** 顯示預覽（圖片、PDF） */
    previewable?: boolean;
    /** 顯示下載（有 url 時） */
    downloadable?: boolean;
    /** 顯示刪除 */
    removable?: boolean;
    /** 刪除前先確認 */
    confirmRemove?: boolean;
    /** 清單名稱；預設「附件」 */
    label?: string;
    /** 沒有檔案時的文字 */
    emptyText?: string;
};
declare var __VLS_12: {
    item: FileListItem;
    index: number;
};
type __VLS_Slots = {} & {
    actions?: (props: typeof __VLS_12) => any;
};
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    remove: (item: FileListItem, index: number) => any;
    download: (item: FileListItem, index: number) => any;
    preview: (item: FileListItem, index: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRemove?: ((item: FileListItem, index: number) => any) | undefined;
    onDownload?: ((item: FileListItem, index: number) => any) | undefined;
    onPreview?: ((item: FileListItem, index: number) => any) | undefined;
}>, {
    label: string;
    items: FileListItem[];
    emptyText: string;
    layout: "list" | "grid";
    removable: boolean;
    previewable: boolean;
    downloadable: boolean;
    confirmRemove: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
