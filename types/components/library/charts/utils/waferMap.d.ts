/**
 * WaferMap 的純計算：格線範圍、晶粒位置、命中測試、良率統計、鍵盤移動
 *
 * 全部不碰 DOM，方便單獨測試。座標系：
 *   - 「格座標」(x, y)：資料裡晶粒的行列（整數），x 往右、y 預設往下（flipY 時往上）
 *   - 「像素座標」：畫布左上角為 (0, 0)
 */
export type WaferShape = 'wafer' | 'panel';
export type WaferNotch = 'top' | 'bottom' | 'left' | 'right' | 'none';
/** 資料裡晶粒行列的範圍（含兩端） */
export interface WaferGrid {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
}
export interface WaferLayout {
    shape: WaferShape;
    /** 晶圓（或面板）外框：圓心與半徑；面板時為外框矩形 */
    cx: number;
    cy: number;
    radius: number;
    frame: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    /** 一顆晶粒的間距（含間隙） */
    pitchX: number;
    pitchY: number;
    /** 格座標 (minX, minY) 那顆晶粒的左上角 */
    originX: number;
    originY: number;
    grid: WaferGrid;
    flipY: boolean;
}
/** 從資料算出行列範圍；沒有資料時回傳 null */
export declare function gridOf(points: Array<{
    x: number;
    y: number;
}>): WaferGrid | null;
/**
 * 排版：把晶粒格子放進 width × height 的畫布。
 *
 * - wafer：外框是圓，晶粒格子置中；格子的對角線不一定在圓內（真實晶圓角落本來就沒有晶粒）。
 *   間距取「直徑 ÷ 較多的那一邊格數」再留一點邊，使最外圈的晶粒不會壓到圓周。
 * - panel：外框是矩形，貼齊格子；dieAspect（寬 / 高）決定晶粒形狀。
 */
export declare function layoutWafer(options: {
    width: number;
    height: number;
    grid: WaferGrid;
    shape?: WaferShape;
    /** 外框與畫布邊緣的距離 */
    padding?: number;
    /** 晶粒寬高比（寬 / 高） */
    dieAspect?: number;
    flipY?: boolean;
    /**
     * 晶圓模式：晶粒「最遠的角」到格子中心的距離（以晶粒高為單位，見 farthestCorner）。
     * 給了就依實際晶粒決定大小 —— 晶粒剛好放進圓內；不給時只看行列數（多片並排要一致時用這個）
     */
    reach?: number | null;
}): WaferLayout;
/**
 * 所有晶粒中，離格子中心最遠的那個角的距離（以晶粒高為單位）。
 * 晶圓排版用它決定晶粒大小：最外圈的晶粒剛好落在圓內，不會凸出圓周。
 */
export declare function farthestCorner(points: Array<{
    x: number;
    y: number;
}>, grid: WaferGrid, dieAspect?: number): number;
/** 格座標 → 晶粒左上角像素 */
export declare function dieRect(layout: WaferLayout, x: number, y: number): {
    x: number;
    y: number;
    width: number;
    height: number;
};
/** 像素 → 格座標（落在格子外時為 null；不檢查該位置有沒有晶粒） */
export declare function cellAt(layout: WaferLayout, px: number, py: number): {
    x: number;
    y: number;
} | null;
/** 定位缺口（notch）或平邊在圓周上的位置：回傳三角形的三個頂點 */
export declare function notchPath(layout: WaferLayout, side: WaferNotch): Array<[number, number]> | null;
/** 「格座標」→ 鍵；用來建立查表 */
export declare const cellKey: (x: number, y: number) => string;
/**
 * 鍵盤移動：從目前的晶粒往 (dx, dy) 方向找下一顆「有資料」的晶粒（跳過缺角與空格）。
 * 超出範圍時停在原地。dy 以畫面方向計（往下為正），flipY 時會換算成資料方向。
 */
export declare function stepCell(has: (x: number, y: number) => boolean, grid: WaferGrid, from: {
    x: number;
    y: number;
}, dx: number, dy: number, flipY?: boolean): {
    x: number;
    y: number;
};
/** 最靠近格子中心的晶粒（鍵盤第一次進入時的起點） */
export declare function centerCell<T extends {
    x: number;
    y: number;
}>(points: T[], grid: WaferGrid): T | null;
export interface BinCount {
    bin: string;
    count: number;
}
export interface YieldSummary {
    total: number;
    pass: number;
    /** 0～1；沒有晶粒時為 null */
    yield: number | null;
    /** 各 bin 的顆數（依第一次出現的順序） */
    counts: BinCount[];
}
/** 統計各 bin 顆數與良率；isPass 判斷一個 bin 是否算良品 */
export declare function summarizeBins(bins: string[], isPass: (bin: string) => boolean): YieldSummary;
export interface RingYield {
    /** 第幾圈（1 = 中心） */
    ring: number;
    total: number;
    pass: number;
    yield: number | null;
    /** 這一圈的內、外半徑（0～1，相對最遠那顆晶粒） */
    inner: number;
    outer: number;
}
/**
 * 依晶粒中心到圓心的距離分成 n 圈（等寬的同心環），統計每一圈的良率。
 * 用來看「邊緣良率掉多少」—— 製程問題常常集中在晶圓外圈。
 * 半徑以格座標計（以一顆晶粒的高為單位）：最遠那顆晶粒的中心落在最外圈；maxRadius 是它的距離。
 */
export declare function ringYields(points: Array<{
    x: number;
    y: number;
    pass: boolean;
}>, grid: WaferGrid, rings: number, dieAspect?: number): {
    maxRadius: number;
    rings: RingYield[];
};
/** 框選的區域（格座標，含兩端；x0 ≤ x1、y0 ≤ y1） */
export interface WaferRegion {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}
/** 區域內晶粒的統計；yield 在沒有晶粒時為 null，數值統計在沒有數值時為 NaN */
export interface WaferRegionSummary {
    total: number;
    pass: number;
    yield: number | null;
    valued: number;
    mean: number;
    min: number;
    max: number;
}
/** 兩個角 → 區域（自動排好大小） */
export declare function normalizeRegion(a: {
    x: number;
    y: number;
}, b: {
    x: number;
    y: number;
}): WaferRegion;
/** 格子是否在區域內 */
export declare function inRegion(region: WaferRegion, x: number, y: number): boolean;
/** 統計區域內的晶粒：顆數、良品數、良率，以及數值的平均、最小、最大 */
export declare function summarizeRegion(items: Array<{
    x: number;
    y: number;
    pass: boolean;
    value?: number | null;
}>, region: WaferRegion): WaferRegionSummary;
