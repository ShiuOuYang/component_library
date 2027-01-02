/**
 * 圖片裁切（ChptImageCropper）的幾何計算。
 *
 * 座標一律是「旋轉 / 翻轉後的圖片」的像素座標（使用者看到的方向）：
 * 旋轉 90° 時寬高對調，裁切框跟著內容一起轉，不會跑到別的地方。
 */
export interface CropRect {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface Size {
    width: number;
    height: number;
}
/** 八個把手：邊（n s e w）與角（ne nw se sw） */
export type CropHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
export declare const CROP_HANDLES: CropHandle[];
/** 旋轉角度（只支援 90° 的倍數） */
export type CropRotation = 0 | 90 | 180 | 270;
/** 旋轉後的圖片大小 */
export declare function rotatedSize(natural: Size, rotation: CropRotation): Size;
export declare function normalizeRotation(deg: number): CropRotation;
/** 置中的初始裁切框：佔圖片 coverage 比例，有比例時取放得下的最大框 */
export declare function initialRect(bounds: Size, aspect?: number | null, coverage?: number): CropRect;
/** 把框推回圖片內（太大時縮到圖片大小） */
export declare function clampRect(r: CropRect, bounds: Size): CropRect;
/** 移動（不超出圖片） */
export declare function moveRect(r: CropRect, dx: number, dy: number, bounds: Size): CropRect;
export interface ResizeOptions {
    bounds: Size;
    /** 寬 ÷ 高；null 為自由 */
    aspect?: number | null;
    /** 最小邊長（圖片像素） */
    min?: number;
}
/**
 * 拖曳把手調整大小：對邊（或對角）固定不動；只拉邊時另一個方向以中心對稱。
 * 有比例時保持比例，角把手依變化比較大的方向決定大小。結果不超出圖片、不小於 min。
 */
export declare function resizeRect(r: CropRect, handle: CropHandle, dx: number, dy: number, o: ResizeOptions): CropRect;
/** 從 a 拖到 b 畫一個新框（有比例時保持比例） */
export declare function rectFromDrag(a: {
    x: number;
    y: number;
}, b: {
    x: number;
    y: number;
}, o: ResizeOptions): CropRect;
/** 改比例：保持中心與大致面積，放不下時縮小 */
export declare function applyAspect(r: CropRect, aspect: number | null, bounds: Size): CropRect;
/** 以中心縮放框（鍵盤 + / −） */
export declare function scaleRect(r: CropRect, factor: number, o: ResizeOptions): CropRect;
/** 圖片轉 90°（dir 1 = 順時針）後，框跟著內容移到新位置；bounds 是轉之前的大小 */
export declare function rotateRect(r: CropRect, bounds: Size, dir: 1 | -1): CropRect;
/** 水平（x）或垂直（y）翻轉後的框 */
export declare function flipRect(r: CropRect, bounds: Size, axis: 'x' | 'y'): CropRect;
export interface OutputSizeOptions {
    width?: number;
    height?: number;
    maxWidth?: number;
    maxHeight?: number;
}
/** 輸出尺寸：給寬或高時依框的比例算另一邊；max 只縮小不放大 */
export declare function outputSize(r: CropRect, o?: OutputSizeOptions): Size;
/** 取整數像素（輸出、v-model 用） */
export declare const roundRect: (r: CropRect) => CropRect;
export declare function isValidRect(r: unknown, bounds: Size): r is CropRect;
export interface CropView {
    /** 縮放：圖片 1px = k 個畫面 px */
    k: number;
    /** 圖片左上角在畫面上的位置 */
    x: number;
    y: number;
}
/** 讓整張圖放進舞台（留 padding）並置中 */
export declare function fitView(stage: Size, image: Size, padding?: number): CropView;
/** 以畫面上某一點為中心縮放；k 限制在 [minK, maxK] */
export declare function zoomView(v: CropView, factor: number, px: number, py: number, minK: number, maxK: number): CropView;
