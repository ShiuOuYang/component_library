/**
 * 可縮放、平移的平面（平面圖、組織圖…）的座標轉換。
 *
 * 畫面座標 = 平面座標 × k + (tx, ty)。
 */

export interface ViewTransform {
  k: number
  tx: number
  ty: number
}

/** 整張平面圖剛好放進畫面（四周留 padding px），置中 */
export function fitTransform(planW: number, planH: number, viewW: number, viewH: number, padding = 16): ViewTransform {
  const w = Math.max(1, viewW - padding * 2)
  const h = Math.max(1, viewH - padding * 2)
  const k = Math.max(1e-6, Math.min(w / Math.max(1e-6, planW), h / Math.max(1e-6, planH)))
  return { k, tx: (viewW - planW * k) / 2, ty: (viewH - planH * k) / 2 }
}

/** 以畫面上的 (cx, cy) 為中心縮放 factor 倍；k 限制在 [minK, maxK] */
export function zoomAt(t: ViewTransform, factor: number, cx: number, cy: number, minK: number, maxK: number): ViewTransform {
  const k = Math.min(maxK, Math.max(minK, t.k * factor))
  const f = k / t.k
  return { k, tx: cx - (cx - t.tx) * f, ty: cy - (cy - t.ty) * f }
}

/** 平移後至少留 margin px 的平面圖在畫面裡（不會整張拖出畫面找不回來） */
export function clampPan(t: ViewTransform, planW: number, planH: number, viewW: number, viewH: number, margin = 48): ViewTransform {
  const w = planW * t.k
  const h = planH * t.k
  return {
    k: t.k,
    tx: Math.min(viewW - margin, Math.max(margin - w, t.tx)),
    ty: Math.min(viewH - margin, Math.max(margin - h, t.ty)),
  }
}

/** 平面座標 → 畫面座標 */
export const toScreen = (t: ViewTransform, x: number, y: number) => ({ x: x * t.k + t.tx, y: y * t.k + t.ty })
