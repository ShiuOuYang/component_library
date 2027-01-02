/**
 * Gerber 幾何計算
 *
 * 純函式：把解析結果換算成 SVG path 與整體邊界，不碰 DOM 也不碰 Vue。
 */
import type { ImageTree, PathSegment } from '@tracespace/plotter';
import type { MoveCommand, ParsedLayer } from './gerber.types';
import type { Bounds } from '../shared/viewportFit';
export { fitToViewport } from '../shared/viewportFit';
export type { Bounds, FitTransform } from '../shared/viewportFit';
/**
 * 把 tracespace 的線段陣列轉成 SVG path 的 d 屬性。
 *
 * 弧的 largeArc / sweep 由起終點的角度差決定：
 * 角度差超過 π 就是大弧，終點角度較大則為正向掃掠。
 *
 * 🔧 tracespace 把同一支工具連續畫的好幾條走線放在同一個陣列裡，中間可能提筆移動過（D02）：
 *    跟上一段接不起來就重新下筆。原本一路連下去，會畫出不存在的走線。
 */
export declare function segmentsToPath(segments: PathSegment[] | undefined | null): string;
/** 一個待計算邊界的圖層：可能來自 tracespace，也可能來自手動解析 */
export interface BoundsSource {
    imageTree?: ImageTree | null;
    parsed?: ParsedLayer | null;
    /**
     * 走 tracespace 渲染時單獨取出的 D02 軌跡。
     * tracespace 的 size 不含提筆移動，要顯示軌跡就得把它補算進來。
     */
    movePaths?: MoveCommand[] | null;
}
/** computeBounds 的選項 */
export interface BoundsOptions {
    /**
     * 是否把 D02 移動軌跡的端點算進邊界。
     *
     * D02 只有在使用者打開軌跡顯示時才畫出來，預設不畫。把它算進邊界會讓
     * 畫面被「看不見的跳刀」撐開（常見的是第一個 D02 從原點跳出去，整張圖
     * 就被拉到含原點的範圍）。因此預設排除，只有真的要顯示軌跡時才納入。
     */
    includeMovePaths?: boolean;
}
/**
 * 計算所有圖層的聯集邊界。
 *
 * 沒有任何有效座標時回傳 null —— 呼叫端據此顯示「無有效座標資料」，
 * 而不是拿 Infinity 去算出 NaN 的 transform。
 */
export declare function computeBounds(layers: BoundsSource[], options?: BoundsOptions): Bounds | null;
