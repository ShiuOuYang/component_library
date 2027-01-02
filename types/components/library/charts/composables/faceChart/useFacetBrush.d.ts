import { type Ref } from 'vue';
import type { XDomain, YDomain } from '../../types/chart.types';
/** 分面之間的同步模式 */
export type FacetSyncMode = 
/** 全部分面共用同一組 domain */
'all'
/** 同一列共用 Y 軸 */
 | 'row'
/** 同一欄共用 X 軸 */
 | 'col'
/** 同列共用 Y、同欄共用 X */
 | 'both'
/** 各分面獨立 */
 | 'none';
/** 某一列的 Y domain（左右軸各自一組） */
export interface RowYDomain {
    yLeft?: YDomain;
    yRight?: YDomain;
}
/** 分面 brush 事件的 payload */
export interface FacetBrushEvent {
    xDomain?: XDomain;
    /** 子圖 x 模式框選時為 null */
    yLeftDomain?: YDomain | null;
    yRightDomain?: YDomain | null;
}
/** 座標軸拖曳事件 */
export interface FacetAxisDragEvent {
    axis: 'x' | 'yLeft' | 'yRight';
    domain?: XDomain | YDomain | null;
}
/** 分面圖表對外發出的事件 */
export type FacetBrushEmit = (event: 'selection-change' | 'axis-drag' | 'zoom-reset', payload?: unknown) => void;
export interface FacetBrushOptions {
    /** 目前由左到右每一欄是哪個分面值 */
    cols: () => readonly string[];
    /** 目前由上到下每一列是哪個分面值 */
    rows: () => readonly string[];
}
/**
 * Facet 圖表 Brush 同步邏輯
 * 支援多種同步模式：全部同步、按列同步、按欄同步、完全獨立
 *
 * 🔧 範圍記在「哪個分面值」，不是第幾欄第幾列：依摘要排列的網格，資料更新後欄列的先後會變，
 *    記第幾欄的話，放大的範圍就套到別欄去了
 */
export declare function useFacetBrush(options?: FacetBrushOptions): {
    currentXDomain: Ref<XDomain | null, XDomain | null>;
    currentYLeftDomain: Ref<YDomain | null, YDomain | null>;
    currentYRightDomain: Ref<YDomain | null, YDomain | null>;
    rowYDomains: Ref<Record<string, RowYDomain>, Record<string, RowYDomain>>;
    colXDomains: Ref<Record<string, XDomain>, Record<string, XDomain>>;
    /**
     * 🔧 原本 resetTrigger 宣告了、handleResetZoom 也會遞增它，但沒有被 return。
     *    GridFacetChart 的 :key 寫成 `…reset${resetTrigger}`，值卻是 undefined，
     *    key 永遠是常數字串 "resetundefined" —— 重置縮放時子圖表不會重新掛載，
     *    brush 的選取框因此永遠清不掉。
     */
    resetTrigger: Ref<number, number>;
    handleSelectionChange: (event: FacetBrushEvent, facetId: string, syncMode: FacetSyncMode, row: number, col: number, emit: FacetBrushEmit) => void;
    handleAxisDrag: (event: FacetAxisDragEvent, facetId: string, syncMode: FacetSyncMode, row: number, col: number, emit: FacetBrushEmit) => void;
    handleResetZoom: (emit?: FacetBrushEmit, remount?: boolean) => void;
    getXDomain: (syncMode: FacetSyncMode, col: number, fallback?: XDomain) => XDomain | undefined;
    getYLeftDomain: (syncMode: FacetSyncMode, row: number, fallback?: YDomain) => YDomain | undefined;
    getYRightDomain: (syncMode: FacetSyncMode, row: number, fallback?: YDomain) => YDomain | undefined;
    hasAnyZoom: () => boolean;
};
