/** 圓點超過這麼多時，不要一筆一個元素，合成路徑來畫（見 dotPath） */
export declare const MANY_DOTS = 1500;
/** 一張圖最多畫這麼多個圓點，再多滑過時就不順了 */
export declare const DRAWN_DOTS = 20000;
/** 合成路徑的圓點要畫多大（半徑）：點越多越小，不然疊成一片，看不出哪裡密、哪裡疏 */
export declare const dotRadius: (count: number, r: number) => number;
/**
 * 折線、面積要畫哪幾筆（遞增的索引）
 *
 * 每一欄像素只留頭、尾、最高、最低（見 minMaxDownsample），尖峰不會不見。座標不是數字的是斷點，照樣斷開。
 * 帶狀圖的上緣、下緣共用 x：一起給，兩邊要留的合在一起
 */
export declare function lineRows(px: ArrayLike<number>, ...edges: ArrayLike<number>[]): number[];
export interface DotPathOptions {
    /** 要畫哪幾筆；不給是全部 */
    rows?: ArrayLike<number>;
    /** 圓點的半徑（px）：幾乎疊在一起的只畫一個，錯開不超過半徑（小圓點不超過 3px） */
    r?: number;
    /** 最多畫幾個；一張圖有好幾格時分著用 */
    max?: number;
    /** 不是圓點、是短線時怎麼畫，例如往下 8px 是 'v8' */
    mark?: string;
}
/**
 * 很多同色的圓點合成一條路徑：每一點是長度為 0 的線段，畫的時候用圓頭
 * （fill="none"、stroke-linecap="round"、stroke-width 是圓點的直徑）
 *
 * ✅ 二十萬個 <circle> 要好幾秒，合成一條路徑不到 0.1 秒。
 * 路徑上沒有各自的元素：滑過、點選改用座標找最近的點（nearestPointIndex）
 */
export declare function dotPath(px: ArrayLike<number>, py: ArrayLike<number>, { mark, ...options }?: DotPathOptions): string;
/** 圓點要畫哪幾筆：超過 max 個時，幾乎疊在一起的只畫一個。座標不是數字的不畫 */
export declare function dotRows(px: ArrayLike<number>, py: ArrayLike<number>, { rows, r, max }?: Omit<DotPathOptions, 'mark'>): number[];
/**
 * 依樣子（顏色、淡不淡）分批，由下往上排好；styleOf 給第 i 點的樣子，其他欄位照抄到那一批
 *
 * 淡的在最下面。🔧 其他的不能一種顏色一口氣畫完：最後一種會蓋掉前面的，看起來像中間全是同一類
 */
export declare function dotBatches<S extends {
    color: string;
    dim?: boolean;
}>(px: ArrayLike<number>, py: ArrayLike<number>, styleOf: (i: number) => S, { rows, r, max }?: Omit<DotPathOptions, 'mark'>): (S & {
    key: string;
    rows: number[];
})[];
/** 分批後每一批合成一條路徑（見 dotBatches、dotPath） */
export declare function dotLayers<S extends {
    color: string;
    dim?: boolean;
}>(px: ArrayLike<number>, py: ArrayLike<number>, styleOf: (i: number) => S, options?: Pick<DotPathOptions, 'r' | 'max'>): (S & {
    d: string;
    key: string;
    rows: number[];
})[];
