import { type Ref } from 'vue';
import * as d3 from 'd3';
import type { BrushDimensions, BrushSelectionPayload, YScale } from '../types/chart.types';
/**
 * useD3Brush - D3 Brush（框選縮放）
 *
 * 封裝「框選一段範圍 → 更新比例尺 domain → 重繪」這個循環，
 * 以及重置按鈕的顯示狀態。
 */
/** brush 結束事件（只取用到的欄位，不綁死 d3 的完整事件型別） */
export interface BrushEndEvent {
    /** 選取範圍的兩個角；未選取時為 null */
    selection: [[number, number], [number, number]] | null;
}
/** handleBrushEnd 需要的比例尺 */
export interface BrushScales {
    /** X 軸必須是 band scale —— 實作用 domain() 逐一比對 band 位置 */
    x: d3.ScaleBand<string>;
    y: YScale;
}
export interface UseD3BrushReturn {
    /** 是否顯示「重置縮放」按鈕 */
    resetBtnShow: Ref<boolean>;
    createBrushInstance: (dimensions: BrushDimensions, onBrushEnd: (event: BrushEndEvent) => void) => d3.BrushBehavior<unknown>;
    handleBrushEnd: (event: BrushEndEvent, scales: BrushScales, redrawCallback: () => void) => void;
    resetZoom: (drawChart: () => void) => void;
}
/** emit 只用到 selection-change 這一個事件 */
type SelectionChangeEmit = (event: 'selection-change', payload: BrushSelectionPayload) => void;
export declare function useD3Brush(emit?: SelectionChangeEmit): UseD3BrushReturn;
export default useD3Brush;
