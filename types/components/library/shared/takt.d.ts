/**
 * 節拍（takt time）計算
 *
 * 節拍時間 = 可用生產時間 ÷ 需求數量：每隔這麼久就要完成一件，才趕得上出貨。
 *
 * taktTime(450 * 60, 300)      // 可用 450 分鐘、要做 300 件 → 90 秒一件
 * taktStatus(75_000, 90_000)   // 'warn'（已用掉 80% 以上）
 * taktPace(10, 960_000, 90_000) // { expected: 10, delta: 0 }：準時
 */
export type TaktStatus = 'ok' | 'warn' | 'over';
/** 節拍時間（秒）；可用時間或需求不合理時回傳 0 */
export declare function taktTime(availableSeconds: number, demand: number): number;
/** 這一件做到目前的狀態：未達 warnAt 為 ok、超過節拍為 over */
export declare function taktStatus(elapsedMs: number, taktMs: number, warnAt?: number): TaktStatus;
/** 依已經生產的時間算出「應該完成幾件」，與實際完成數相比 */
export declare function taktPace(done: number, activeMs: number, taktMs: number): {
    expected: number;
    delta: number;
};
/** 毫秒 → 'm:ss'；signed 時超過的部分加 '+'。倒數用無條件進位（還剩 0.2 秒顯示 0:01） */
export declare function formatTaktTime(ms: number, options?: {
    signed?: boolean;
    ceil?: boolean;
}): string;
