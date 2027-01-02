export type QrErrorLevel = 'L' | 'M' | 'Q' | 'H';
/** 深色模組為 true 的方陣；空字串或超過 40 版的容量（約 2.9KB）回傳 null */
export declare function qrMatrix(value: string, level?: QrErrorLevel): boolean[][] | null;
