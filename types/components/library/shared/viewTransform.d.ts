/**
 * 可縮放、平移的平面（平面圖、組織圖…）的座標轉換。
 *
 * 畫面座標 = 平面座標 × k + (tx, ty)。
 */
export interface ViewTransform {
    k: number;
    tx: number;
    ty: number;
}
/** 整張平面圖剛好放進畫面（四周留 padding px），置中 */
export declare function fitTransform(planW: number, planH: number, viewW: number, viewH: number, padding?: number): ViewTransform;
/** 以畫面上的 (cx, cy) 為中心縮放 factor 倍；k 限制在 [minK, maxK] */
export declare function zoomAt(t: ViewTransform, factor: number, cx: number, cy: number, minK: number, maxK: number): ViewTransform;
/** 平移後至少留 margin px 的平面圖在畫面裡（不會整張拖出畫面找不回來） */
export declare function clampPan(t: ViewTransform, planW: number, planH: number, viewW: number, viewH: number, margin?: number): ViewTransform;
/** 平面座標 → 畫面座標 */
export declare const toScreen: (t: ViewTransform, x: number, y: number) => {
    x: number;
    y: number;
};
