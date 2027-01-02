import { type CropRect, type CropRotation, type OutputSizeOptions, type Size } from '../shared/imageCropper';
export interface CropState {
    rect: CropRect;
    rotation: CropRotation;
    flipX: boolean;
    flipY: boolean;
}
export interface CropOutputOptions extends OutputSizeOptions {
    /** 'image/png'（預設）、'image/jpeg'、'image/webp' */
    type?: string;
    /** jpeg / webp 的品質 0–1 */
    quality?: number;
    /** 底色（jpeg 沒有透明，預設為黑色） */
    background?: string | null;
}
export interface ChptImageCropperProps {
    /** 圖片網址或 DataURL */
    src?: string | null;
    /** 裁切框（v-model，旋轉 / 翻轉後的圖片像素座標） */
    modelValue?: CropRect | null;
    /** 寬 ÷ 高；null 為自由 */
    aspect?: number | null;
    /** 工具列的比例選項（空陣列不顯示） */
    aspectOptions?: {
        label: string;
        value: number | null;
    }[];
    /** 圓形遮罩（大頭照）；輸出 PNG 時圓外透明 */
    shape?: 'rect' | 'circle';
    /** 最小邊長（圖片像素） */
    minSize?: number;
    /** 舞台高度 */
    height?: number | string;
    toolbar?: boolean;
    /** 顯示裁切後的即時預覽 */
    preview?: boolean;
    /** 預覽最大邊長（px） */
    previewSize?: number;
    /** 三分線 */
    guides?: boolean;
    /** 最大放大倍率（相對全覽） */
    maxZoom?: number;
    crossOrigin?: 'anonymous' | 'use-credentials' | null;
    disabled?: boolean;
}
declare function getCanvas(o?: CropOutputOptions): HTMLCanvasElement | null;
declare function getDataURL(o?: CropOutputOptions): string | null;
declare function getBlob(o?: CropOutputOptions): Promise<Blob | null>;
declare function rotate(dir: 1 | -1): void;
declare function flip(axis: 'x' | 'y'): void;
declare function zoom(factor: number, cx?: number, cy?: number): void;
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptImageCropperProps, {
    /** 裁切後的 canvas（給 width / height / maxWidth / maxHeight 決定輸出大小） */
    getCanvas: typeof getCanvas;
    /** 裁切後的 Blob（預設 PNG） */
    getBlob: typeof getBlob;
    /** 裁切後的 DataURL */
    getDataURL: typeof getDataURL;
    /** 旋轉 90°（1 = 順時針） */
    rotate: typeof rotate;
    /** 水平（x）或垂直（y）翻轉 */
    flip: typeof flip;
    /** 放大縮小畫面（不改裁切框） */
    zoom: typeof zoom;
    /** 回到初始：不旋轉、不翻轉、全覽、預設框 */
    reset: typeof reset;
    /** 目前的框、旋轉、翻轉 */
    state: import("vue").ComputedRef<CropState | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (state: CropState) => any;
    error: () => any;
    load: (size: Size) => any;
    "update:modelValue": (rect: CropRect) => any;
    "update:aspect": (aspect: number | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptImageCropperProps> & Readonly<{
    onChange?: ((state: CropState) => any) | undefined;
    onError?: (() => any) | undefined;
    onLoad?: ((size: Size) => any) | undefined;
    "onUpdate:modelValue"?: ((rect: CropRect) => any) | undefined;
    "onUpdate:aspect"?: ((aspect: number | null) => any) | undefined;
}>, {
    disabled: boolean;
    toolbar: boolean;
    height: number | string;
    crossOrigin: "anonymous" | "use-credentials" | null;
    modelValue: CropRect | null;
    src: string | null;
    shape: "rect" | "circle";
    maxZoom: number;
    aspect: number | null;
    aspectOptions: {
        label: string;
        value: number | null;
    }[];
    minSize: number;
    preview: boolean;
    previewSize: number;
    guides: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
