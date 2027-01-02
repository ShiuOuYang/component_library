type Span = [number, number];
/** 這個鍵把看到的範圍變成幾倍：0.5 放大、2 縮小、Infinity 看全部；不是縮放的鍵是 null */
export declare function zoomFactor(key: string): number | null;
/** 連續的軸：以 at 為中心縮放，不超出 full；null 是看全部 */
export declare function zoomSpan(span: Span, at: number, k: number, full: Span, minSpan?: number): Span | null;
/** 一筆一格的軸（第幾筆到第幾筆，含頭尾）：以第 at 筆為中心縮放，至少留 min 筆；null 是看全部 */
export declare function zoomItems([a, z]: Span, at: number, k: number, total: number, min?: number): Span | null;
/** 移到剛好看得到 lo～hi，已經看得到就不動；edge 是離邊界至少留多少，不超出 full */
export declare function slideTo([a, b]: Span, lo: number, hi: number, full?: Span, edge?: number): Span;
/** 類別軸的縮放：all 是全部的類別，shown 是看得到的那一段；at 沒有給就用正中間。null 是看全部 */
export declare function zoomNames(all: string[], shown: string[], at: string | null, k: number, min?: number): string[] | null;
/** 類別軸的平移：移到剛好看得到 name，已經看得到就原樣傳回 */
export declare function slideNames(all: string[], shown: string[], name: string): string[];
export {};
