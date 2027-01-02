/**
 * 提示框照實際大小放哪裡（純函式）：不跑出畫面、不蓋住指到的標記與游標
 */
/** 視窗座標的範圍 */
export interface TipArea {
    left: number;
    top: number;
    right: number;
    bottom: number;
}
/** 游標或手指的位置 */
export interface TipPointer {
    x: number;
    y: number;
    /** 手指或觸控筆：手會擋住下方 */
    touch: boolean;
    /** 正指著圖面上的標記：標記很大、或標示的位置很遠時，提示框靠過來 */
    follow: boolean;
}
export interface TooltipSpot {
    left: number;
    top: number;
    /** false：哪裡都放不下，只能貼在角落（可能蓋到標記或游標） */
    fits: boolean;
}
export interface TooltipFitInput {
    /** 提示框的實際大小 */
    width: number;
    height: number;
    /** 指到的標記。只是一個點時四邊相同 */
    anchor: TipArea;
    /** 用鍵盤操作時沒有 */
    pointer: TipPointer | null;
    /** 依序試：先留在圖裡，放不下才用看得到的整個範圍 */
    areas: TipArea[];
    /**
     * 先試哪裡。right（預設）、left：放旁邊，再試另一邊、下方、上方。
     * above：只放上方或下方（一整列、迷你圖：旁邊是同一筆資料，不能蓋）
     */
    prefer?: 'right' | 'left' | 'above';
}
/** 提示框與標記的間隔 */
export declare const TIP_GAP = 12;
/** 標記有一部分離游標太遠：這時提示框是照游標放的，游標移動時要跟著 */
export declare const isFar: (a: TipArea, { x, y }: {
    x: number;
    y: number;
}) => boolean;
/** 游標動了以後，已經放好的提示框要不要換位置：擋到游標（或手），或離太遠了 */
export declare function isMisplaced(box: TipArea, pointer: TipPointer): boolean;
/**
 * 提示框放哪裡（純計算，視窗座標）
 *
 * 滑鼠：標記的右邊 → 左邊 → 下方 → 上方；手指：上方優先，手才不會擋住。
 * 會蓋到游標時往外推，推出範圍就換下一個位置；標記旁邊都放不下，就只避開游標。
 * 還是放不下（提示框比畫面大）時，貼齊範圍、離游標遠的那一角。
 */
export declare function fitTooltip({ width: w, height: h, anchor: mark, pointer, areas, prefer }: TooltipFitInput): TooltipSpot;
