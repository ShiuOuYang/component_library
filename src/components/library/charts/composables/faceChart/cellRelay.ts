import type { InjectionKey } from 'vue'
import type { FacetXKey } from './facetCursor'

/** 分面網格用鍵盤換格時，把停在哪個 X、看哪一條系列交給下一格：分面圖就是要比同一個 X */
export interface CellRelay {
  /** 上一格停在哪個 X；沒有停著時為 null */
  x: FacetXKey | null
  /** 上一格用 ↑↓ 選的是第幾條系列；-1 為沒選過 */
  series: number
  /** 正在換格（點滑鼠換格時不接著停，免得多跳出一個提示框） */
  moving: boolean
}

export const CELL_RELAY: InjectionKey<CellRelay> = Symbol('grid-cell-relay')
