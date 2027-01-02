/**
 * routeInterlock - 過站檢查（ChptRouteInterlock 使用，也可在後端做同樣的檢查）
 *
 * 每個序號依途程（工站順序）一站一站過。到了某一站先檢查：
 * - 前面每個必經站最後一次都是良品（沒做就是跳站）
 * - 最後一次過站不是不良（不良要先修理、在原站重測）
 * - 這一站還沒過（不能重複過站）
 */
export interface RouteStation {
    id: string;
    /** 顯示名稱 */
    name?: string;
    /** 選配站（不檢查有沒有做） */
    optional?: boolean;
}
export type RouteResult = 'pass' | 'fail';
export interface RoutePass {
    id: string;
    serial: string;
    /** 工站 id */
    station: string;
    result: RouteResult;
    /** epoch ms */
    at: number;
    by?: string;
}
export type RouteBlockKind = 'station' | 'skipped' | 'failed' | 'repeat';
export interface RouteCheck {
    ok: boolean;
    /** 擋下的原因 */
    kind?: RouteBlockKind;
    /** 跳過的必經站（kind = 'skipped'） */
    missing?: string[];
    /** 最後一次過站（kind = 'failed' / 'repeat'） */
    last?: RoutePass;
}
export type RouteStationStatus = 'pending' | 'pass' | 'fail';
/** 這個序號的過站紀錄，依時間排序 */
export declare function serialHistory(passes: readonly RoutePass[], serial: string): RoutePass[];
/** 這個序號在某一站最後一次的紀錄 */
export declare function lastAtStation(passes: readonly RoutePass[], serial: string, station: string): RoutePass | null;
/** 每一站的狀態（最後一次的結果） */
export declare function routeProgress(route: readonly RouteStation[], passes: readonly RoutePass[], serial: string): {
    station: RouteStation;
    status: RouteStationStatus;
    last: RoutePass | null;
}[];
/** 下一個該過的必經站；全部完成為 null */
export declare function nextStation(route: readonly RouteStation[], passes: readonly RoutePass[], serial: string): RouteStation | null;
/** 檢查序號能不能在這一站過站；allowRepeat 時已過的站可以再過 */
export declare function checkRoute(route: readonly RouteStation[], passes: readonly RoutePass[], serial: string, station: string, allowRepeat?: boolean): RouteCheck;
export interface RouteStationSummary {
    /** 過站的序號數 */
    serials: number;
    pass: number;
    fail: number;
    /** 一次就良品的序號比例（0 ~ 1）；沒有資料為 null */
    firstPassYield: number | null;
}
/** 某一站的統計（只算 since 之後） */
export declare function summarizeStation(passes: readonly RoutePass[], station: string, since?: number): RouteStationSummary;
