/**
 * 動線圖（Spaghetti diagram）：人員或物料在廠區內的移動路線。
 *
 * - 站點（工作站、料架、倉庫…）有平面座標（公尺）；路線是依序經過的站點，count 是每班走幾趟
 * - 距離：直線（euclidean）或沿走道的直角距離（manhattan）
 * - 重複路段：同一對站點之間（不分方向）被走過 2 趟以上
 * - 交叉：不共用端點的兩段路線在平面上相交（動線互相干擾、容易碰撞的地方）
 * - 改善前後比較：總距離、趟數、交叉點數的差異
 */
export interface SpaghettiStation {
    id: string;
    label: string;
    /** 中心座標（公尺） */
    x: number;
    y: number;
    /** 方框大小（公尺；預設 2 × 1.4） */
    w?: number;
    h?: number;
}
export interface SpaghettiRoute {
    id: string;
    label: string;
    /** 依序經過的站點 id */
    stops: string[];
    /** 每班走幾趟（預設 1） */
    count?: number;
    color?: string;
}
export type SpaghettiMetric = 'euclidean' | 'manhattan';
export interface SpaghettiSegment {
    routeId: string;
    from: string;
    to: string;
    length: number;
    /** 這段被走的趟數（= 路線的 count） */
    count: number;
}
export interface SpaghettiEdge {
    /** 不分方向的站點對（字母順序） */
    a: string;
    b: string;
    length: number;
    /** 所有路線合計走過的趟數 */
    trips: number;
    routes: string[];
}
export interface SpaghettiCrossing {
    x: number;
    y: number;
    /** 相交的兩段：[路線, 起點, 終點] */
    segments: [[string, string, string], [string, string, string]];
}
export interface SpaghettiRouteSummary {
    id: string;
    label: string;
    /** 一趟的距離 */
    length: number;
    count: number;
    /** 距離 × 趟數 */
    total: number;
    /** 站點 id 不存在而略過的站 */
    missing: string[];
}
export interface SpaghettiSummary {
    routes: SpaghettiRouteSummary[];
    /** 所有路線的距離 × 趟數 */
    totalDistance: number;
    trips: number;
    /** 平均每趟距離 */
    perTrip: number;
    edges: SpaghettiEdge[];
    /** 重複路段（trips ≥ 2） */
    repeated: SpaghettiEdge[];
    crossings: SpaghettiCrossing[];
    segments: SpaghettiSegment[];
}
export declare function stationDistance(a: {
    x: number;
    y: number;
}, b: {
    x: number;
    y: number;
}, metric?: SpaghettiMetric): number;
/** 兩線段的交點（不含端點相接、平行或重疊）；沒有相交時回傳 null */
export declare function segmentIntersection(p1: {
    x: number;
    y: number;
}, p2: {
    x: number;
    y: number;
}, p3: {
    x: number;
    y: number;
}, p4: {
    x: number;
    y: number;
}): {
    x: number;
    y: number;
} | null;
interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}
/**
 * 路段的畫法（交叉判斷也用同一條）。直線距離是一段直線；直角距離是一個轉角的兩小段，
 * 轉角在「先橫後直」或「先直後橫」中選穿過其他站點較少的（一樣時先橫後直）。
 */
export declare function segmentPath(a: {
    x: number;
    y: number;
}, b: {
    x: number;
    y: number;
}, metric: SpaghettiMetric, obstacles?: Box[]): {
    x: number;
    y: number;
}[];
/** 某個路段要避開的站點（兩端點以外的所有站點） */
export declare function obstaclesFor(stations: SpaghettiStation[], from: string, to: string): Box[];
export declare function summarizeSpaghetti(stations: SpaghettiStation[], routes: SpaghettiRoute[], metric?: SpaghettiMetric): SpaghettiSummary;
export interface SpaghettiComparison {
    before: SpaghettiSummary;
    after: SpaghettiSummary;
    /** 距離減少（正值為減少，0 ~ 1）；改善前為 0 時為 null */
    distanceReduction: number | null;
    distanceSaved: number;
    crossingsDelta: number;
    tripsDelta: number;
}
export declare function compareSpaghetti(stations: SpaghettiStation[], before: SpaghettiRoute[], after: SpaghettiRoute[], metric?: SpaghettiMetric, afterStations?: SpaghettiStation[]): SpaghettiComparison;
/** 一個站點的進出：與它相連的每一段（依趟數多到少）、合計趟數與經過的路線 */
export interface SpaghettiStationFlows {
    station: string;
    /** 進出合計趟數（相連各段趟數的和） */
    visits: number;
    edges: {
        other: string;
        trips: number;
        length: number;
        routes: string[];
    }[];
    routes: string[];
}
export declare function stationFlows(summary: SpaghettiSummary, station: string): SpaghettiStationFlows;
export {};
