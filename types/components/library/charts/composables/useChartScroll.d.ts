import { type Ref } from 'vue';
import type { ItemIdentity } from '../utils/trackItems';
/** 由左到右的每一期（每一點）：是哪一期、在哪裡 */
export interface ScrollColumns<T> extends ItemIdentity<T> {
    items: () => readonly T[];
    /** 第 i 期的位置（svg 座標） */
    x: (i: number) => number;
}
export interface UseChartScrollOptions<T> {
    /** 整張圖的寬度（svg 的 width） */
    width: () => number;
    /** 固定在左邊的座標軸占多寬：捲到某個位置時要讓開 */
    pinned?: () => number;
    /** 照時間排的圖：一開始看最新的（最右邊）；停在最右邊時，資料變多也跟著看最新的 */
    latest?: boolean;
    /** 一開始要看的位置（已經有選取的項目）；null 為沒有 */
    initial?: () => number | null;
    /** 資料往前推一期時，正在看的那幾期留在原處；停在最右邊看最新的不受影響 */
    columns?: ScrollColumns<T>;
}
export interface ChartScroll {
    /** 框裡看得到的範圍（svg 座標，含固定在左邊的部分）；放得下、不用捲時是 [-Infinity, Infinity] */
    view: Readonly<Ref<readonly [number, number]>>;
    /** 把 svg 座標 x0～x1 捲進畫面，已經看得到就不動。鍵盤一格一格移動時用 */
    reveal: (x0: number, x1?: number) => void;
    /** 跳到一個位置：看不到時捲到中間，兩邊都看得到前後 */
    jumpTo: (x: number) => void;
    /** 鍵盤游標從哪裡開始：第 i 個看不到時，從看得到的裡面離它最近的開始（x 由左到右排） */
    startFrom: (i: number, count: number, x: (i: number) => number) => number;
}
/**
 * 圖比框寬、在自己的框裡左右捲的圖共用：一開始看哪裡、把某個位置捲進畫面
 *
 * 鍵盤移動游標、跳到下一個訊號、外面改了選取時，要看的位置可能在框外，要捲過去。
 * 手指或滑鼠點的不要捲：點的當下圖動了，手指底下就換成別的東西。
 */
export declare function useChartScroll<T = unknown>(target: Ref<HTMLElement | null | undefined>, options: UseChartScrollOptions<T>): ChartScroll;
