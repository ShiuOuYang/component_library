/**
 * PCB 幾何計算
 *
 * 純函式：把結構化資料換算成 SVG path 與整體邊界，不碰 DOM 也不碰 Vue。
 */
import type { Bounds } from '../shared/viewportFit';
import type { PcbData, PcbElement, PcbPoint } from './pcb.types';
/** 焊盤尺寸缺失時的預設值（mm） */
export declare const DEFAULT_PAD_SIZE = 0.6;
/** 過孔外徑缺失時的預設值（mm） */
export declare const DEFAULT_VIA_OUTER = 0.6;
/**
 * 把折線點陣列轉成 SVG path 的 d 屬性。
 *
 * closed 為 true 時補上 Z（板框與銅箔區域要封閉）。
 */
export declare function pathToD(points: PcbPoint[] | undefined | null, closed: boolean): string;
/** 取出資料裡所有的元素（有 layers 就攤平，否則用頂層的 elements） */
export declare function collectElements(data: PcbData | null | undefined): PcbElement[];
/** computeBounds 的選項 */
export interface PcbBoundsOptions {
    /** 焊盤沒給尺寸時採用的預設值 */
    defaultPadSize?: number;
}
/**
 * 計算整塊板子的邊界。
 *
 * 有 board.width / height 時直接採用（那是板子的實際輪廓，比逐一掃元素
 * 更可靠）；否則掃過所有元素取聯集。都算不出來時回傳 null，呼叫端據此
 * 放棄渲染，而不是拿 Infinity 去算出 NaN 的 transform。
 */
export declare function computeBounds(data: PcbData | null | undefined, options?: PcbBoundsOptions): Bounds | null;
