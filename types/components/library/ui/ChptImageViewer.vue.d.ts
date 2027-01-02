/**
 * ChptImageViewer（CHPT 主題） - 全螢幕圖片檢視
 *
 * ChptImage 點開預覽用的就是它；也可以單獨用來看一組圖（檢驗照片、AOI 瑕疵圖）：
 * ```vue
 * <ChptImageViewer v-model:open="open" v-model:index="i" :images="photos" />
 * ```
 *
 * 操作：
 *   - ← → 上 / 下一張，+ / − 或滾輪縮放（對著游標的位置），0 重設，R 旋轉，Esc 關閉
 *   - 點兩下放大那個位置、再點兩下還原；放大後可以拖曳移動（不會整張拖出畫面）
 *   - 手指：兩指縮放、左右滑換上 / 下一張
 *   - 點圖片外的空白處關閉
 * 無障礙：模態 dialog（焦點困在裡面、背景不捲動、關閉後焦點回到原本的元素），
 * 目前第幾張與說明文字以 live region 報讀。
 *
 * 正在看的時候圖片更新了（現場又拍了幾張、刪掉幾張），還是看同一張，放大與旋轉也留著；
 * 換了位置的送出 update:index。
 */
export interface ViewerImage {
    src: string;
    alt?: string;
}
interface ChptImageViewerProps {
    open?: boolean;
    images: (string | ViewerImage)[];
    /** v-model:index：目前第幾張 */
    index?: number;
    /** 到最後一張再往後時回到第一張 */
    loop?: boolean;
    thumbnails?: boolean;
    minScale?: number;
    maxScale?: number;
}
declare function reset(): void;
declare function rotate(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptImageViewerProps, {
    zoomIn: () => void;
    zoomOut: () => void;
    reset: typeof reset;
    rotate: typeof rotate;
    next: () => void;
    prev: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: () => any;
    "update:open": (value: boolean) => any;
    "update:index": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptImageViewerProps> & Readonly<{
    onClose?: (() => any) | undefined;
    "onUpdate:open"?: ((value: boolean) => any) | undefined;
    "onUpdate:index"?: ((value: number) => any) | undefined;
}>, {
    open: boolean;
    index: number;
    loop: boolean;
    thumbnails: boolean;
    minScale: number;
    maxScale: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
