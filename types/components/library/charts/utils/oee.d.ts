/**
 * OEE（設備綜合效率）與六大損失的計算。
 *
 * 時間的流向（都用同一個時間單位，例如分鐘）：
 *   計畫生產時間
 *   − 設備故障、換線調整（稼動損失）       = 稼動時間（run time）
 *   − 小停機、速度降低（性能損失）         = 淨稼動時間（net run time）
 *   − 啟動不良、製程不良（品質損失）       = 有效時間（valuable time）
 * 稼動率 A = 稼動時間 ÷ 計畫時間；性能稼動率 P = 淨稼動 ÷ 稼動；良率 Q = 有效 ÷ 淨稼動；OEE = A × P × Q = 有效 ÷ 計畫。
 *
 * 現場資料常常是「停機分鐘 + 理想週期時間 + 生產數 + 良品數」：用 oeeFromCounts 換算成六大損失的時間。
 */
export declare const OEE_LOSSES: readonly ["breakdown", "setup", "minorStops", "reducedSpeed", "startupRejects", "productionRejects"];
export type OeeLossKey = (typeof OEE_LOSSES)[number];
export type OeeLossGroup = 'availability' | 'performance' | 'quality';
export declare const OEE_LOSS_GROUP: Record<OeeLossKey, OeeLossGroup>;
export interface OeeInput {
    id: string;
    name: string;
    /** 計畫生產時間（已扣掉休息、計畫保養等計畫停機） */
    plannedTime: number;
    /** 六大損失（時間；與 plannedTime 同單位） */
    losses: Partial<Record<OeeLossKey, number>>;
}
export type OeeStepKind = 'total' | 'loss';
export type OeeTotalKey = 'planned' | 'runTime' | 'netRunTime' | 'valuable';
export interface OeeStep {
    kind: OeeStepKind;
    key: OeeTotalKey | OeeLossKey;
    /** 長條的起點與終點（時間） */
    from: number;
    to: number;
    /** 這一段的時間（損失為正數） */
    value: number;
    group?: OeeLossGroup;
}
export interface OeeResult {
    planned: number;
    runTime: number;
    netRunTime: number;
    valuable: number;
    availability: number;
    performance: number;
    quality: number;
    oee: number;
    /** 實際採用的損失（總和超過計畫時間時依序截掉） */
    losses: Record<OeeLossKey, number>;
    /** 各類損失合計 */
    groupLoss: Record<OeeLossGroup, number>;
    /** 瀑布圖的每一段 */
    steps: OeeStep[];
    /** 最大的單項損失 */
    biggestLoss: OeeLossKey | null;
}
export declare function computeOee(input: Pick<OeeInput, 'plannedTime' | 'losses'>): OeeResult;
export interface OeeCountsInput {
    /** 計畫生產時間（分鐘） */
    plannedTime: number;
    /** 設備故障（分鐘） */
    breakdown?: number;
    /** 換線調整（分鐘） */
    setup?: number;
    /** 記錄到的小停機（分鐘）；其餘的性能損失算成速度降低 */
    minorStops?: number;
    /** 理想週期時間（秒 / 件） */
    idealCycleTime: number;
    /** 總生產數 */
    totalCount: number;
    /** 良品數 */
    goodCount: number;
    /** 其中啟動（換線後調機）的不良數；其餘不良算製程不良 */
    startupRejects?: number;
}
/**
 * 由停機時間與生產數量換算六大損失（分鐘）。
 * 淨稼動時間 = 理想週期時間 × 總數；有效時間 = 理想週期時間 × 良品數。
 */
export declare function oeeFromCounts(c: OeeCountsInput): Pick<OeeInput, 'plannedTime' | 'losses'>;
/** 世界級水準（Nakajima）：OEE 85%，稼動率 90%、性能 95%、良率 99.9% */
export declare const OEE_WORLD_CLASS: {
    oee: number;
    availability: number;
    performance: number;
    quality: number;
};
/** 各項損失要減少的比例（0～1；例如 0.25 = 減少 25%） */
export type OeeImprovements = Partial<Record<OeeLossKey, number>>;
export interface OeeSimulation {
    /** 目前的結果 */
    base: OeeResult;
    /** 套用改善後的結果 */
    simulated: OeeResult;
    /** OEE 增加多少（比例，0.05 = 5 個百分點） */
    deltaOee: number;
    /** 多出的有效時間 */
    recovered: number;
}
/**
 * 模擬改善：把指定的損失依比例減少，重算 OEE
 * @description 減少的時間依序回到下一個階段（例如故障減少 → 稼動時間變長），比例會夾在 0～1 之間
 */
export declare function simulateOeeImprovement(input: Pick<OeeInput, 'plannedTime' | 'losses'>, improvements: OeeImprovements): OeeSimulation;
