import { ref, type Ref } from 'vue'
import type { XDomain, YDomain } from '../../types/chart.types'

/** 分面之間的同步模式 */
export type FacetSyncMode =
  /** 全部分面共用同一組 domain */
  | 'all'
  /** 同一列共用 Y 軸 */
  | 'row'
  /** 同一欄共用 X 軸 */
  | 'col'
  /** 同列共用 Y、同欄共用 X */
  | 'both'
  /** 各分面獨立 */
  | 'none'

/** 某一列的 Y domain（左右軸各自一組） */
export interface RowYDomain {
  yLeft?: YDomain
  yRight?: YDomain
}

/** 分面 brush 事件的 payload */
export interface FacetBrushEvent {
  xDomain?: XDomain
  /** 子圖 x 模式框選時為 null */
  yLeftDomain?: YDomain | null
  yRightDomain?: YDomain | null
}

/** 座標軸拖曳事件 */
export interface FacetAxisDragEvent {
  axis: 'x' | 'yLeft' | 'yRight'
  domain?: XDomain | YDomain | null
}

/** 分面圖表對外發出的事件 */
export type FacetBrushEmit = (
  event: 'selection-change' | 'axis-drag' | 'zoom-reset',
  payload?: unknown
) => void

export interface FacetBrushOptions {
  /** 目前由左到右每一欄是哪個分面值 */
  cols: () => readonly string[]
  /** 目前由上到下每一列是哪個分面值 */
  rows: () => readonly string[]
}

/**
 * Facet 圖表 Brush 同步邏輯
 * 支援多種同步模式：全部同步、按列同步、按欄同步、完全獨立
 *
 * 🔧 範圍記在「哪個分面值」，不是第幾欄第幾列：依摘要排列的網格，資料更新後欄列的先後會變，
 *    記第幾欄的話，放大的範圍就套到別欄去了
 */
export function useFacetBrush(options?: FacetBrushOptions) {
  const colKey = (col: number): string => options?.cols()[col] ?? String(col)
  const rowKey = (row: number): string => options?.rows()[row] ?? String(row)

  // ===== 全域 Domain（用於 'all' 模式） =====
  const currentXDomain = ref<XDomain | null>(null) as Ref<XDomain | null>
  const currentYLeftDomain = ref<YDomain | null>(null) as Ref<YDomain | null>
  const currentYRightDomain = ref<YDomain | null>(null) as Ref<YDomain | null>

  // ===== 分組 Domain（用於 'row' 和 'col' 模式） =====
  const rowYDomains = ref<Record<string, RowYDomain>>({})
  const colXDomains = ref<Record<string, XDomain>>({})

  // ===== Reset Trigger（用於通知子圖表清除 brush selection） =====
  const resetTrigger = ref(0)

  /**
   * 處理選取範圍變化
   * @param {Object} event - 選取事件 { xDomain, yLeftDomain, yRightDomain }
   * @param {String} facetId - 分面 ID
   * @param {String} syncMode - 同步模式 'all' | 'row' | 'col' | 'none'
   * @param {Number} row - 當前圖表的列索引
   * @param {Number} col - 當前圖表的欄索引
   * @param {Function} emit - Vue emit 函數
   */
  const handleSelectionChange = (
    event: FacetBrushEvent,
    facetId: string,
    syncMode: FacetSyncMode,
    row: number,
    col: number,
    emit: FacetBrushEmit
  ): void => {
    const rowName = rowKey(row)
    const colName = colKey(col)

    if (syncMode === 'all') {
      // ✅ 模式 1：全部同步
      if (event.xDomain) currentXDomain.value = event.xDomain;
      if (event.yLeftDomain) currentYLeftDomain.value = event.yLeftDomain;
      if (event.yRightDomain) currentYRightDomain.value = event.yRightDomain;
    } else if (syncMode === 'row') {
      // ✅ 模式 2：同列共享 Y 軸
      if (event.yLeftDomain || event.yRightDomain) {
        // 🔧 不可變更新：創建新物件觸發 Vue 響應式
        const newRowData = { ...(rowYDomains.value[rowName] || {}) };
        if (event.yLeftDomain) newRowData.yLeft = event.yLeftDomain;
        if (event.yRightDomain) newRowData.yRight = event.yRightDomain;
        
        rowYDomains.value = {
          ...rowYDomains.value,
          [rowName]: newRowData
        };
      }
    } else if (syncMode === 'col') {
      // ✅ 模式 3：同欄共享 X 軸
      if (event.xDomain) {
        // 🔧 不可變更新：創建新物件觸發 Vue 響應式
        colXDomains.value = {
          ...colXDomains.value,
          [colName]: event.xDomain
        };
      }
    } else if (syncMode === 'both') {
      // ✅ 模式 4：同列共享 Y 軸 + 同欄共享 X 軸（最智慧模式）
      if (event.xDomain) {
        // 🔧 不可變更新：創建新物件觸發 Vue 響應式
        colXDomains.value = {
          ...colXDomains.value,
          [colName]: event.xDomain
        };
      }
      if (event.yLeftDomain || event.yRightDomain) {
        // 🔧 不可變更新：創建新物件觸發 Vue 響應式
        const newRowData = { ...(rowYDomains.value[rowName] || {}) };
        if (event.yLeftDomain) newRowData.yLeft = event.yLeftDomain;
        if (event.yRightDomain) newRowData.yRight = event.yRightDomain;
        
        rowYDomains.value = {
          ...rowYDomains.value,
          [rowName]: newRowData
        };
      }
    }
    
    
    emit('selection-change', { ...event, facetId, row, col });
  };

  /**
   * 處理座標軸拖曳
   * @param {Object} event - 拖曳事件 { axis, domain }
   * @param {String} facetId - 分面 ID
   * @param {String} syncMode - 同步模式
   * @param {Number} row - 當前圖表的列索引
   * @param {Number} col - 當前圖表的欄索引
   * @param {Function} emit - Vue emit 函數
   */
  const handleAxisDrag = (
    event: FacetAxisDragEvent,
    facetId: string,
    syncMode: FacetSyncMode,
    row: number,
    col: number,
    emit: FacetBrushEmit
  ): void => {
    if (!event.domain) {
      emit('axis-drag', { ...event, facetId, row, col })
      return
    }
    const rowName = rowKey(row)
    const colName = colKey(col)

    if (syncMode === 'all') {
      if (event.axis === 'x') {
        currentXDomain.value = event.domain as XDomain
      }
    } else {
      /**
       * 🔧 原本寫成
       *      else if (syncMode === 'col' || syncMode === 'both') { …處理 x… }
       *      else if (syncMode === 'row' || syncMode === 'both') { …處理 y… }
       *    第二個 'both' 永遠不可達（已被前一個分支攔截），所以 both 模式下
       *    拖曳 Y 軸完全沒有作用 —— 由 TypeScript 的 TS2367 抓到。
       *    both 的語意是「同欄共用 X + 同列共用 Y」，兩者都要處理。
       */
      const syncsX = syncMode === 'col' || syncMode === 'both'
      const syncsY = syncMode === 'row' || syncMode === 'both'

      if (syncsX && event.axis === 'x') {
        colXDomains.value[colName] = event.domain as XDomain
      }

      if (syncsY && (event.axis === 'yLeft' || event.axis === 'yRight')) {
        if (!rowYDomains.value[rowName]) {
          rowYDomains.value[rowName] = {}
        }
        if (event.axis === 'yLeft') {
          rowYDomains.value[rowName].yLeft = event.domain as YDomain
        } else {
          rowYDomains.value[rowName].yRight = event.domain as YDomain
        }
      }
    }

    emit('axis-drag', { ...event, facetId, row, col })
  };

  /**
   * 重置縮放
   * @param {Function} emit - Vue emit 函數
   * @param {Boolean} remount - 每一格重新掛載，清掉它自己的縮放。用鍵盤重設時不要：焦點會不見
   */
  const handleResetZoom = (emit?: FacetBrushEmit, remount = true): void => {
    
    // 清空所有 domain
    currentXDomain.value = null;
    currentYLeftDomain.value = null;
    currentYRightDomain.value = null;
    rowYDomains.value = {};
    colXDomains.value = {};
    
    // 🔧 觸發 resetTrigger 通知所有子圖表清除 brush selection
    if (remount) resetTrigger.value++;
    
    
    if (emit) {
      emit('zoom-reset');
    }
  };

  /**
   * 獲取指定位置的 X Domain
   * @param {String} syncMode - 同步模式
   * @param {Number} col - 欄索引
   * @param {*} fallback - 預設值
   */
  const getXDomain = (
    syncMode: FacetSyncMode,
    col: number,
    fallback?: XDomain
  ): XDomain | undefined => {
    let result: XDomain | null | undefined
    if (syncMode === 'all') {
      result = currentXDomain.value
    } else if (syncMode === 'col' || syncMode === 'both') {
      result = colXDomains.value[colKey(col)];
    } else {
      result = fallback;
    }

    // 沒有框選 / 同步的範圍時退回該格自己的 domain。
    // 🔧 原本同步模式下完全不看 fallback：沒縮放時傳下去的是 undefined，
    //    呼叫端明確指定的 domain（以及 scales: 'fixed' 的共用範圍）都被忽略。
    return result ?? fallback ?? undefined
  }

  /**
   * 獲取指定位置的 Y Left Domain
   * @param {String} syncMode - 同步模式
   * @param {Number} row - 列索引
   * @param {*} fallback - 預設值
   */
  const getYLeftDomain = (
    syncMode: FacetSyncMode,
    row: number,
    fallback?: YDomain
  ): YDomain | undefined => {
    let result: YDomain | null | undefined
    if (syncMode === 'all') {
      result = currentYLeftDomain.value
    } else if (syncMode === 'row' || syncMode === 'both') {
      result = rowYDomains.value[rowKey(row)]?.yLeft;
    } else {
      result = fallback;
    }

    // 沒有框選 / 同步的範圍時退回該格自己的 domain。
    // 🔧 原本同步模式下完全不看 fallback：沒縮放時傳下去的是 undefined，
    //    呼叫端明確指定的 domain（以及 scales: 'fixed' 的共用範圍）都被忽略。
    return result ?? fallback ?? undefined
  }

  /**
   * 獲取指定位置的 Y Right Domain
   * @param {String} syncMode - 同步模式
   * @param {Number} row - 列索引
   * @param {*} fallback - 預設值
   */
  const getYRightDomain = (
    syncMode: FacetSyncMode,
    row: number,
    fallback?: YDomain
  ): YDomain | undefined => {
    let result: YDomain | null | undefined
    if (syncMode === 'all') {
      result = currentYRightDomain.value
    } else if (syncMode === 'row' || syncMode === 'both') {
      result = rowYDomains.value[rowKey(row)]?.yRight;
    } else {
      result = fallback;
    }

    // 沒有框選 / 同步的範圍時退回該格自己的 domain。
    // 🔧 原本同步模式下完全不看 fallback：沒縮放時傳下去的是 undefined，
    //    呼叫端明確指定的 domain（以及 scales: 'fixed' 的共用範圍）都被忽略。
    return result ?? fallback ?? undefined
  }

  /**
   * 檢查是否有任何縮放（只看畫面上的欄與列：放大成一格時，別欄的縮放先留著，不算）
   */
  const hasAnyZoom = (): boolean => {
    const zoomed = (domains: object, shown?: readonly string[]) => Object.keys(domains).some((k) => !shown || shown.includes(k))
    return !!(
      currentXDomain.value || 
      currentYLeftDomain.value || 
      currentYRightDomain.value ||
      zoomed(rowYDomains.value, options?.rows()) ||
      zoomed(colXDomains.value, options?.cols())
    );
  };

  return {
    // 全域 Domain（向後兼容）
    currentXDomain,
    currentYLeftDomain,
    currentYRightDomain,
    
    // 分組 Domain
    rowYDomains,
    colXDomains,

    /**
     * 🔧 原本 resetTrigger 宣告了、handleResetZoom 也會遞增它，但沒有被 return。
     *    GridFacetChart 的 :key 寫成 `…reset${resetTrigger}`，值卻是 undefined，
     *    key 永遠是常數字串 "resetundefined" —— 重置縮放時子圖表不會重新掛載，
     *    brush 的選取框因此永遠清不掉。
     */
    resetTrigger,
    
    // 方法
    handleSelectionChange,
    handleAxisDrag,
    handleResetZoom,
    getXDomain,
    getYLeftDomain,
    getYRightDomain,
    hasAnyZoom,
  };
}
