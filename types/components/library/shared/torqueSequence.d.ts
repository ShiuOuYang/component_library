/**
 * 鎖附順序與扭力（ChptTorqueSequence）：一個工件上好幾顆螺絲，要照規定順序鎖、每顆扭力（與角度）在規格內。
 *
 * 電動起子或扭力扳手每送一筆結果就判定：位置對不對、數值有沒有在上下限內；
 * 不合格可以重鎖，但同一顆重鎖超過次數就整件判 NG。所有函式都回傳新的資料，不改動傳入的。
 */
export interface TorquePoint {
    id: string;
    /** 顯示名稱（例如「M4-1」）；沒給時用順序編號 */
    label?: string;
    /** 在圖上的位置（0–1，相對寬高）；沒給時排成格子 */
    x?: number;
    y?: number;
    /** 扭力下限 / 上限（N·m）；沒給時用整體規格 */
    min?: number;
    max?: number;
    /** 角度下限 / 上限（度）；沒給時不檢查 */
    angleMin?: number;
    angleMax?: number;
}
export interface TorqueSpec {
    min: number;
    max: number;
    angleMin?: number;
    angleMax?: number;
}
export interface TorqueReading {
    /** 扭力 */
    torque: number;
    /** 角度 */
    angle?: number;
    /** 時間（epoch 毫秒） */
    at?: number;
}
export type TorqueCheck = 'ok' | 'low' | 'high' | 'angle-low' | 'angle-high';
export interface TorqueAttempt extends TorqueReading {
    pointId: string;
    check: TorqueCheck;
}
export type TorquePointState = 'pending' | 'current' | 'ok' | 'retry' | 'ng';
export interface TorqueProgress {
    /** 每個位置的狀態 */
    states: Record<string, TorquePointState>;
    /** 下一顆要鎖的位置；全部完成或整件 NG 時為 null */
    current: string | null;
    /** 已合格的數量 */
    done: number;
    /** 整件結果：進行中、全部合格、NG（某一顆重鎖超過次數） */
    result: 'running' | 'pass' | 'fail';
    /** 每個位置的嘗試次數 */
    attempts: Record<string, number>;
}
/** 這一顆實際用的規格 */
export declare function pointSpec(point: TorquePoint, spec: TorqueSpec): TorqueSpec;
/** 判定一筆結果；邊界值本身算合格 */
export declare function checkTorque(reading: TorqueReading, spec: TorqueSpec): TorqueCheck;
/**
 * 依嘗試紀錄算出每一顆的狀態；current 為依順序第一顆還沒合格的。
 * maxAttempts 為每顆最多鎖幾次（含第一次）；0 不限。
 */
export declare function torqueProgress(points: readonly TorquePoint[], attempts: readonly TorqueAttempt[], maxAttempts?: number): TorqueProgress;
/** 位置沒給座標時排成格子：回傳 0–1 的座標 */
export declare function gridLayout(count: number, cols?: number): {
    x: number;
    y: number;
}[];
