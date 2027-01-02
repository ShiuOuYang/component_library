/**
 * 改善提案：提案檢查、評分與獎勵等級、狀態流轉、合計。
 */
/** 效益類別：安全、品質、成本、交期、士氣 */
export type KaizenBenefit = 'safety' | 'quality' | 'cost' | 'delivery' | 'morale';
export declare const KAIZEN_BENEFITS: readonly KaizenBenefit[];
export type KaizenStatus = 'submitted' | 'approved' | 'implemented' | 'closed' | 'declined';
export interface KaizenCriterion {
    id: string;
    label: string;
    max: number;
}
export interface KaizenTier {
    /** 總分達到這個分數就是這個等級 */
    min: number;
    grade: string;
    /** 獎金 */
    reward: number;
}
export declare const DEFAULT_KAIZEN_TIERS: readonly KaizenTier[];
export interface KaizenDraft {
    title: string;
    /** 現況問題 */
    problem: string;
    /** 改善做法 */
    idea: string;
    benefits: KaizenBenefit[];
    /** 預估每年節省金額 */
    saving?: number | null;
    area?: string;
}
export interface KaizenEvent {
    status: KaizenStatus;
    at: number;
    by?: string;
    note?: string;
}
export interface KaizenIdea {
    id: string;
    title: string;
    problem: string;
    idea: string;
    benefits: KaizenBenefit[];
    saving?: number;
    area?: string;
    proposer?: string;
    at: number;
    status: KaizenStatus;
    scores?: Record<string, number>;
    score?: number;
    grade?: string;
    reward?: number;
    /** 實施後的實際每年節省金額 */
    actualSaving?: number;
    history: KaizenEvent[];
}
export type KaizenRejectKind = 'noTitle' | 'noProblem' | 'noIdea' | 'tooShort' | 'noBenefit' | 'badScore' | 'badMove';
/** 提案前檢查 */
export declare function checkKaizenDraft(draft: KaizenDraft, minLength?: number): KaizenRejectKind | null;
/** 評分合計；有項目沒打分或超出範圍時回傳 null */
export declare function kaizenScore(criteria: readonly KaizenCriterion[], scores: Readonly<Record<string, number | null | undefined>>): {
    score: number;
    max: number;
} | null;
/** 依總分取獎勵等級 */
export declare function kaizenTier(score: number, tiers?: readonly KaizenTier[]): KaizenTier | null;
/** 狀態能不能這樣流轉 */
export declare function canKaizenMove(from: KaizenStatus, to: KaizenStatus): boolean;
export interface KaizenSummary {
    total: number;
    byStatus: Record<KaizenStatus, number>;
    /** 已實施與結案的實際節省（沒填實際值時用預估） */
    saving: number;
    /** 核准提案的獎金合計 */
    reward: number;
}
export declare function kaizenSummary(ideas: readonly KaizenIdea[]): KaizenSummary;
/** 下一個提案編號：KZ-年月-流水號（每月重算） */
export declare function nextKaizenId(ideas: readonly KaizenIdea[], at?: number): string;
