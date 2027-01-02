/** 右上角要留多寬：文字、左右內距與框線（22）、離右邊的 8，再加一點間隔 */
export declare const cornerWidth: (text: string) => number;
/**
 * 標題或圖例有沒有伸到按鈕底下（量畫面上實際的位置）
 * @param root 整張圖
 * @param heads 圖上方的標題、圖例、統計
 */
export declare function cornerTaken(root: HTMLElement | null, heads: (HTMLElement | null)[], text: string): boolean;
