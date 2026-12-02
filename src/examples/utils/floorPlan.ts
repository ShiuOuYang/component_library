/**
 * 廠區配置圖（ChptFloorPlan）的座標與縮放
 *
 * 平面圖用自己的單位（公尺、格子都可以）：planWidth × planHeight。
 * 畫面座標 = 平面座標 × k + (tx, ty)。
 */

import type { EquipmentItem } from '@/examples/utils/equipment'
import { clampPan, fitTransform, toScreen, zoomAt, type ViewTransform } from '@/components/library/shared/viewTransform'

export { clampPan, fitTransform, toScreen, zoomAt, type ViewTransform }

/** 機台在平面圖上的位置（左上角）與大小 */
export interface FloorPlanItem extends EquipmentItem {
  x: number
  y: number
  /** 寬、高；預設 4 × 3 */
  w?: number
  h?: number
}

/** 區域（產線、倉庫、走道…） */
export interface FloorZone {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
  /** 底色（任何 CSS 顏色）；不給時是淡灰 */
  color?: string
}

export const DEFAULT_ITEM_SIZE = { w: 4, h: 3 }


/** 把某一台移到畫面中央（鍵盤移動到畫面外的機台時用），不改變縮放 */
export function centerOn(t: ViewTransform, item: FloorPlanItem, viewW: number, viewH: number): ViewTransform {
  const w = item.w ?? DEFAULT_ITEM_SIZE.w
  const h = item.h ?? DEFAULT_ITEM_SIZE.h
  const cx = (item.x + w / 2) * t.k
  const cy = (item.y + h / 2) * t.k
  return { k: t.k, tx: viewW / 2 - cx, ty: viewH / 2 - cy }
}

/** 這一台是否（至少有一部分）在畫面裡 */
export function isVisible(t: ViewTransform, item: FloorPlanItem, viewW: number, viewH: number): boolean {
  const a = toScreen(t, item.x, item.y)
  const b = toScreen(t, item.x + (item.w ?? DEFAULT_ITEM_SIZE.w), item.y + (item.h ?? DEFAULT_ITEM_SIZE.h))
  return b.x > 0 && b.y > 0 && a.x < viewW && a.y < viewH
}
