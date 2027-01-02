/**
 * 用鍵盤框選（內部用）：Shift 加方向鍵，框往那個方向撐大；馬上往回按就縮回來。
 *
 * 換了方向，前一個方向就定下來：先往右、再上、再左、再下，繞一圈四邊都框得到，
 * 不用從框的角落開始 —— 散佈的點，角落上通常沒有點可以停。
 *
 * inward：反過來，從整塊開始，按哪個方向就只留那一側（格子裡沒有「目前的點」可以當起點時）
 */
type Span = [number, number];
/** 框的範圍（像素）：x 左到右、y 上到下 */
export interface KeyBox {
    x: Span;
    y: Span;
}
/** 同一條軸上連續按的這一輪：從哪個範圍開始、移了幾步（往右、往下為正） */
export interface KeyRun {
    axis: 'x' | 'y';
    from: Span;
    steps: number;
}
export declare const isArrow: (key: string) => boolean;
/** 每按一次移多少（像素）：短邊的二十分之一，兩個方向一樣 */
export declare const boxStep: (width: number, height: number) => number;
/** 剛開始的框：以這一點為中心、半徑 r，不超出繪圖區 */
export declare const boxAround: (x: number, y: number, r: number, size: {
    x: number;
    y: number;
}) => KeyBox;
/**
 * 按一次方向鍵之後的框。
 * @param box  目前的框（像素，左上角為 0）
 * @param run  上一次傳回來的 run；框在別的地方改過（拖曳、v-model、換大小）時會自動重新開始
 * @param size 繪圖區的寬、高
 */
export declare function stretchBox(box: KeyBox, run: KeyRun | null, key: string, size: {
    x: number;
    y: number;
}, step: number, inward?: boolean): {
    box: KeyBox;
    run: KeyRun;
};
/** 滑鼠真的動了：圖的下面多出一行字時，Chrome 會替停在原地的滑鼠補送一個 mousemove */
export declare const mouseMoved: (e: MouseEvent) => boolean;
export {};
