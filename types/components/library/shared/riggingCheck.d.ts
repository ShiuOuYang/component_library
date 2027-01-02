/**
 * 吊掛計算：依吊索支數與吊角（吊索與水平面的夾角）算出每支吊索受力，
 * 與吊具額定荷重（WLL）、檢查有效期與吊車額定荷重比對。
 * 三支或四支吊索預設只算兩支受力（保守做法，因為吊點高低不一時不會平均分擔）。
 */
export interface RigSling {
    id: string;
    name: string;
    /** 單支額定荷重（kg，垂直吊掛時） */
    wll: number;
    /** 檢查有效期限（毫秒）；不給時不檢查 */
    inspectedUntil?: number;
}
export interface RigPlan {
    /** 吊物重量（kg） */
    load: number;
    /** 吊具、吊鉤等附加重量（kg） */
    riggingWeight?: number;
    /** 吊索支數 1–4 */
    legs: number;
    /** 吊角（度，與水平面的夾角）；單支垂直吊掛為 90 */
    angle: number;
}
export type RigAngleState = 'good' | 'caution' | 'poor' | 'invalid';
export interface RigResult {
    /** 承受荷重的吊索支數 */
    bearingLegs: number;
    /** 角度係數 1 / sin θ，取兩位小數 */
    factor: number;
    /** 每支吊索受力（kg，取整數） */
    tension: number;
    /** 吊車總荷重（吊物 + 吊具） */
    hookLoad: number;
    angleState: RigAngleState;
}
export type RigRejectKind = 'noLoad' | 'noSling' | 'angleTooLow' | 'slingExpired' | 'slingOverload' | 'craneOverload';
export interface RigRecord {
    id: string;
    at: number;
    load: number;
    riggingWeight: number;
    legs: number;
    angle: number;
    sling: string;
    slingName: string;
    tension: number;
    /** 吊索使用率（tension / wll），取三位小數 */
    utilization: number;
    hookLoad: number;
    note?: string;
    by?: string;
}
/** 吊角狀態：≥ 60° 良好、45–60° 注意、30–45° 不佳、< 30° 不可吊 */
export declare function rigAngleState(angle: number): RigAngleState;
/** 承受荷重的吊索支數 */
export declare function rigBearingLegs(legs: number, conservative?: boolean): number;
/** 吊掛計算 */
export declare function rigCalc(plan: RigPlan, conservative?: boolean): RigResult;
/** 吊掛前檢查 */
export declare function checkRig(plan: RigPlan, sling: RigSling | undefined, opts?: {
    craneWll?: number;
    now?: number;
    conservative?: boolean;
}): RigRejectKind | null;
/** 下一個吊掛紀錄編號：RG-年月日-流水號 */
export declare function nextRigId(records: readonly RigRecord[], at?: number): string;
