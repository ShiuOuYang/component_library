/**
 * 直梯／延伸梯架設檢查：由梯長與底距算出架設角度（4:1 原則約 75.5°），
 * 作為上下樓層通道時梯頂需高出上方平台至少 1 m，並逐項確認防滑、固定等現場條件。
 */
export declare const LADDER_ITEMS: readonly ["feet", "secured", "condition", "ground", "clear"];
export type LadderItem = (typeof LADDER_ITEMS)[number];
export interface LadderLimits {
    /** 最小角度（度） */
    minAngle: number;
    /** 最大角度（度） */
    maxAngle: number;
    /** 梯頂高出平台最小值 m */
    extension: number;
}
export declare const LADDER_LIMITS: LadderLimits;
/** 4:1 原則的理想角度 */
export declare const LADDER_IDEAL_ANGLE: number;
export interface LadderGeometry {
    /** 與地面夾角（度） */
    angle: number;
    /** 梯頂高度 m */
    height: number;
    /** 高出平台 m；沒有平台時為 null */
    extension: number | null;
}
export interface LadderCheck {
    id: string;
    location: string;
    at: number;
    /** 梯長 m（底部到靠牆支點） */
    length: number;
    /** 底距 m（梯腳到牆） */
    base: number;
    /** 上方平台高度 m */
    landing?: number;
    angle: number;
    extension?: number;
    items: Record<LadderItem, boolean>;
    pass: boolean;
    /** 不合格原因 */
    issues: LadderIssue[];
    by?: string;
}
export type LadderIssue = 'tooSteep' | 'tooShallow' | 'shortTop' | LadderItem;
/** 由梯長與底距計算角度與高度；幾何不合理時回傳 null */
export declare function ladderGeometry(length: number, base: number, landing?: number | null): LadderGeometry | null;
/** 某梯長建議的底距範圍與理想值 */
export declare function ladderBaseRange(length: number, limits?: LadderLimits): {
    min: number;
    ideal: number;
    max: number;
};
/** 列出不合格原因 */
export declare function ladderIssues(g: LadderGeometry, items: Partial<Record<LadderItem, boolean>>, limits?: LadderLimits): LadderIssue[];
export type LadderRejectKind = 'noLocation' | 'noGeometry';
export declare function nextLadderId(checks: readonly LadderCheck[], at?: number): string;
