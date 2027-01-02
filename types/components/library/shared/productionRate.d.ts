/**
 * productionRate - 工單進度的計算（ChptOrderProgress 使用，也可單獨用在看板、報表）
 *
 * - 速率：用「累計完成數」的取樣點（時間、數量）算最近一段時間的每小時產出，
 *   比「總數 / 開工到現在」更能反映現在的速度（中間停過機也不會被平均掉）
 * - 預計完成：剩餘數量 / 速率
 * - 狀態：已完成、會超過交期、比計畫速率慢、正常
 */
export interface RateSample {
    /** 時間（epoch 毫秒） */
    at: number;
    /** 到這個時間為止的累計完成數 */
    done: number;
}
export type OrderStatus = 'done' | 'late' | 'behind' | 'onTrack' | 'unknown';
export interface OrderProgressInput {
    target: number;
    good: number;
    ng?: number;
}
export interface OrderProgressSummary {
    /** 良品 + 不良 */
    done: number;
    /** 還差幾個良品 */
    remaining: number;
    /** 良品 / 目標（0 ~ 1，可超過 1） */
    ratio: number;
    /** 良率（0 ~ 1）；還沒有產出時為 null */
    yield: number | null;
}
/** 數量摘要 */
export declare function orderProgress(input: OrderProgressInput): OrderProgressSummary;
/**
 * 每小時產出：以最後一個取樣點為準往前 windowMs，取「視窗開始時（或之前最近）」的取樣點與最後一點計算。
 * 數量只在變化時才記點，所以視窗內可能沒有點，要用視窗開始前最近的一點當基準。
 * 取樣點不足兩個、時間差太短（< minSpanMs）時回傳 null。
 */
export declare function productionRate(samples: readonly RateSample[], windowMs?: number, minSpanMs?: number): number | null;
/** 預計完成時間；速率為 0 / null 時為 null，已完成時為 now */
export declare function estimateFinish(remaining: number, ratePerHour: number | null, now?: number): number | null;
/**
 * 狀態：
 * - done：良品達到目標
 * - late：有交期，預計完成時間超過交期（或已過交期還沒完成）
 * - behind：有計畫速率，目前速率低於計畫的 tolerance（預設 90%）
 * - onTrack：有速率，以上都沒有
 * - unknown：還算不出速率
 */
export declare function orderStatus(options: {
    remaining: number;
    rate: number | null;
    eta: number | null;
    dueAt?: number | null;
    planRate?: number | null;
    now?: number;
    tolerance?: number;
}): OrderStatus;
/** 加入一個取樣點：數量沒變時不加點、數量變少時重新開始；超過 keepMs 的舊點丟掉（至少留最後兩點） */
export declare function pushRateSample(samples: readonly RateSample[], sample: RateSample, keepMs?: number): RateSample[];
