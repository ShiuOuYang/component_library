/**
 * 座標軸刻度文字：放不放得下、轉了角度後佔多高、要標哪幾個（純函式）
 * @internal
 */
import type * as d3 from 'd3';
import type { ChartMargin } from '../types/chart.types';
/** 刻度文字大小（與元件樣式一致） */
export declare const TICK_FONT = 12;
/** 沒旋轉的刻度文字往下佔多高（刻度線 6 + 間隔 3 + 文字） */
export declare const TICK_HEIGHT = 22;
/** 刻度線 6 + 間隔 3：刻度文字離軸多遠 */
export declare const TICK_OFFSET = 9;
/** 刻度文字的寬度 */
export declare const tickWidth: (text: string) => number;
/** 一組刻度文字裡最寬的 */
export declare const widestTick: (texts: readonly string[]) => number;
/**
 * 軸旁邊要留多寬，最長的刻度文字才不會被切掉：至少 min，最多 max
 * @param beside 同一側除了文字還要多少：文字兩邊的空白、軸的名稱、色階
 */
export declare function axisRoom(texts: readonly string[], fontSize: number, { min, beside, max }: {
    min: number;
    beside?: number;
    max?: number;
}): number;
/** 置中的刻度文字：最前面、最後面的會超出圖時往裡移一點 */
export declare function tickX(x: number, text: string, fontSize: number, right: number, left?: number): number;
/** 從 x 開始寫的文字，到圖的邊緣還有多寬 */
export declare const sideRoom: (x: number, anchor: "start" | "middle" | "end", width: number) => number;
/** 寬 width 的刻度文字轉 deg 度後，從 X 軸往下佔多高 */
export declare function rotatedHeight(width: number, deg: number): number;
/** 反過來：往下只有 height、往旁邊只有 side 可用時，文字最寬能多寬 */
export declare function rotatedRoom(height: number, side: number, deg: number): number;
/** 刻度文字可以用多少空間 */
export interface LabelRoom {
    room: number;
    /** 差這麼一點放不下時不截 */
    slack: number;
}
/**
 * 刻度文字可以用多少空間（X 軸是高度、Y 軸是寬度）
 * @param free 留白扣掉軸標題、圖例後剩多少
 * @param wanted 全部寫完要多少
 * @param given 留白是不是使用端給的
 */
export declare function labelRoom(free: number, wanted: number, given: boolean): LabelRoom;
/** 同一條軸的刻度文字：放得下（或只差 slack 那麼一點）就整個寫，不然截短；room 是每一個可以用多寬 */
export declare function fitTicks(texts: readonly string[], room: number | readonly number[], slack?: number | readonly number[]): string[];
/** 刻度文字要留多高：轉了角度時看最寬的那個，最多佔圖高的四成 */
export declare function tickSpace(widest: number, deg: number, chartHeight: number): number;
/**
 * 類別標籤放不放得下
 * @param widths 各標籤的寬度
 * @param step 相鄰兩個標籤的距離
 * @returns every 隔幾個標一個；max 每個標籤最寬多少（超過就截短）
 * 🔧 隔幾個標一個時大多還是要截短，就再多隔一點、整個寫（至少標得出三個）：「2026-10-1」比「2026…」看得懂
 */
export declare function fitBandLabels(widths: readonly number[], step: number): {
    every: number;
    max: number;
};
export interface PointTick {
    /** 第幾個 */
    i: number;
    x: number;
    label: string;
    /** 截短了才有：完整的名稱 */
    full: string | null;
    /** 滑到的、選取的 */
    strong?: boolean;
}
/**
 * 等距的點（樣本、期別）要標哪幾個、寫什麼：名稱不相疊、不超出圖的邊緣
 * @param opts at 第 i 個點的 x；step 相鄰兩點的距離；width 圖的寬度；from、to 只標這一段（拖曳放大時）；
 *   least 隔幾個標一個時，相鄰兩個至少隔多遠
 */
export declare function pointTicks(names: readonly string[], { at, step, fontSize, width, from, to, least }: {
    at: (i: number) => number;
    step: number;
    fontSize: number;
    width: number;
    from?: number;
    to?: number;
    least?: number;
}): PointTick[];
/**
 * 滑到的、選取的那幾個一定標，而且寫完整；被壓到的其他名稱讓開
 * @param strong 要標的是第幾個，前面的優先
 */
export declare function strongTicks(ticks: readonly PointTick[], strong: readonly (number | null | undefined)[], { name, at, fontSize, width }: {
    name: (i: number) => string;
    at: (i: number) => number;
    fontSize: number;
    width: number;
}): PointTick[];
/**
 * 連續軸的刻度數：從 wanted 往下減，直到相鄰的標籤不重疊
 * @param ticksOf 給刻度數，回傳每個有文字的刻度的位置與文字
 */
export declare function fitTickCount(wanted: number, ticksOf: (n: number) => {
    at: number;
    text: string;
}[]): number;
export interface BandTickOptions {
    scale: d3.ScaleBand<string>;
    /** 類別顯示的文字 */
    text: (category: string) => string;
    /** 旋轉角度；0 為不轉 */
    rotate: number;
    /** 轉了角度時，刻度文字往下可以用多高 */
    room: number;
    /** 只差這麼一點放不下時不截 */
    slack?: number;
    /** 繪圖區左右各留多寬：轉了角度的文字可以往旁邊伸出去 */
    left: number;
    right: number;
    /** 最多標幾個；預設依寬度，相鄰至少隔 20px */
    maxTicks?: number;
}
/**
 * 類別軸要標哪幾個、各自放得下的文字
 * @description 類別很多時只標一部分（10 萬個類別各一個 text 會卡死頁面）；
 *   沒轉角度時標籤比一格寬就截短，連四個字都放不下才隔幾個標一個；轉了角度時不超出圖外、不蓋到下面的東西
 */
export declare function bandTicks({ scale, text, rotate, room, slack, left, right, maxTicks }: BandTickOptions): {
    shown: string[];
    label: (category: string) => string;
};
/**
 * 斜著寫（−45 度，由右上往左下）的名稱要標哪幾個、寫什麼；間隔可以不一樣寬
 * @param items at 是名稱對到的 x；priority 大的先標（預設由左到右）
 * @param opts room 往下可以用多高、left 圖的左緣在 x 的哪裡
 * @returns 每一個要寫的文字；null 是太擠、不標
 */
export declare function tiltedLabels(items: readonly {
    at: number;
    text: string;
    priority?: number;
}[], { fontSize, room, left }: {
    fontSize: number;
    room: number;
    left: number;
}): (string | null)[];
export interface BandName {
    /** 名稱對到的 x */
    at: number;
    text: string;
    /** 平放時可以用多寬 */
    width: number;
    /** 太擠時大的先標，預設由左到右 */
    priority?: number;
}
/**
 * 長條下方的名稱：全部放得下就平放；有一個放不下就全部斜著寫，不把名稱切到只剩一兩個字
 * @param opts left 圖的左緣在 x 的哪裡；chartHeight 圖高（斜著寫最多占四成）；flat 平放時要留多高
 * @returns height 要留多高；texts 每一個要寫的文字，null 是太擠、不標
 */
export declare function bandNames(items: readonly BandName[], { fontSize, left, chartHeight, flat }: {
    fontSize: number;
    left: number;
    chartHeight: number;
    flat: number;
}): {
    tilted: boolean;
    height: number;
    texts: (string | null)[];
    full: (string | null)[];
};
/** 名稱的 <text> 屬性：平放時置中、基線在 top + drop；斜著寫時右上角對到 (x, top) */
export declare function bandNameAttrs(tilted: boolean, x: number, top: number, drop: number): Record<string, string | number>;
/** 刻度文字的角度：負角度由右上往左下（靠右對齊），正角度由左上往右下（靠左對齊），0 為水平置中 */
export declare function tiltTickText<E extends d3.BaseType, D, P extends d3.BaseType, PD>(texts: d3.Selection<E, D, P, PD> | d3.Transition<E, D, P, PD>, rotate: number): void;
/** 直的座標軸要留多寬：刻度文字、軸標題，外側再留 4 */
export declare const axisSpace: (widest: number, title: boolean) => number;
export interface BandFrameInput {
    width: number;
    height: number;
    /** X 軸各類別顯示的文字 */
    texts: readonly string[];
    /** 使用端指定的角度；沒給時放得下就放平，放不下轉 -45 度 */
    angle: number | null | undefined;
    /** 有沒有 X 軸標題 */
    title: boolean;
    /** 左右兩側的東西（座標軸、圖例）要多寬 */
    left: number;
    right: number;
    /** 使用端給的留白，可以只給其中幾邊 */
    margin: Partial<ChartMargin> | undefined;
}
export interface BandFrame {
    left: number;
    right: number;
    bottom: number;
    /** X 刻度文字的角度 */
    rotate: number;
    /** X 刻度文字往下可以用多高（傳給 bandTicks） */
    room: number;
    slack: number;
    /** X 軸標題的基線，從軸往下算 */
    titleY: number;
}
/** X 軸是類別的圖：左右與下方留多寬、刻度文字轉不轉角度 */
export declare function bandFrame({ width, height, texts, angle, title, left, right, margin }: BandFrameInput): BandFrame;
