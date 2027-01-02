/**
 * hexbin —— 六角形分格（HexbinChart 用）
 *
 * 點太多（上萬筆）時散佈圖會糊成一片、看不出哪裡最密。把平面切成大小一樣的六角形，
 * 數每一格有幾個點，用顏色深淺表示密度。六角形比正方形更接近圓，相鄰格的距離都一樣，
 * 看起來不會有方格那種橫豎條紋。
 *
 * 這裡的座標都是「畫面像素」（已經過比例尺換算），格子是尖頂朝上的排法：
 * 同一列相鄰兩格的中心距離 dx = √3·r，列與列的距離 dy = 1.5·r，奇數列往右錯開半格。
 */
export interface HexbinPixel {
    x: number;
    y: number;
}
export interface HexBin {
    /** `${i},${j}`：第 j 列第 i 格 */
    key: string;
    i: number;
    j: number;
    /** 格子中心（像素） */
    cx: number;
    cy: number;
    /** 落在這一格的點在輸入陣列中的索引 */
    indices: number[];
    count: number;
}
export type HexDirection = 'left' | 'right' | 'up' | 'down';
/** 格子的橫向、縱向間距 */
export declare function hexGeometry(r: number): {
    dx: number;
    dy: number;
};
/** 格子中心 */
export declare function hexCenter(i: number, j: number, r: number): {
    x: number;
    y: number;
};
/**
 * 某個像素落在哪一格
 * @description 先找最近的列與格，靠近列與列交界時再比較另一個候選格的中心距離
 */
export declare function hexBinOf(x: number, y: number, r: number): {
    i: number;
    j: number;
};
/**
 * 把一群像素點分進六角格
 * @returns 有點的格子，依點數由多到少（同數依列、格排序，結果穩定）
 */
export declare function hexbinPixels(points: readonly HexbinPixel[], r: number): HexBin[];
/** 以 (0,0) 為中心的六角形路徑（尖頂朝上） */
export declare function hexPath(r: number): string;
/** 點數範圍（沒有格子時 [0, 1]） */
export declare function hexCountExtent(bins: readonly HexBin[]): [number, number];
/**
 * 鍵盤移動：從第 from 格往某個方向，找最近的格子
 * @description 只看該方向的格子；分數 = 主方向距離 + 2 × 側向偏移，偏得越多越不優先
 * @returns 新的索引；那個方向沒有格子時回傳 from
 */
export declare function hexStep(bins: readonly HexBin[], from: number, dir: HexDirection): number;
/** 一格裡的點在資料單位下的範圍與平均 */
export declare function hexbinSummary(values: readonly {
    x: number;
    y: number;
}[], indices: readonly number[]): {
    xRange: [number, number];
    yRange: [number, number];
    xMean: number;
    yMean: number;
};
export interface HexCore {
    bins: HexBin[];
    /** 這些格子裡的點數 */
    count: number;
    /** 佔全部格子裡的點的比例（0～1），至少是要求的比例 */
    share: number;
}
/**
 * 涵蓋指定比例的點，最少需要哪些格子
 * @description 從最密的格子開始加，加到超過 share 為止；圈出來的就是資料集中的地方（可能不只一塊）
 * @param bins 依點數由多到少（hexbinPixels 的結果）
 */
export declare function hexCore(bins: readonly HexBin[], share: number): HexCore | null;
/** 一群格子的外框路徑：只畫隔壁不在這群裡的邊 */
export declare function hexOutline(bins: readonly HexBin[], r: number): string;
