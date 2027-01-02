type TimeInput = number | string | Date | null | undefined;
export interface QualificationRequirement {
    /** 技能 / 證照代碼 */
    skill: string;
    /** 顯示名稱（沒給時用代碼） */
    name?: string;
    /** 至少要幾級（預設用 checkQualification 的 defaultLevel） */
    level?: number;
    /** false：只提醒不擋（例如建議具備的技能） */
    required?: boolean;
}
export interface OperatorSkill {
    level: number;
    /** 證照有效期限；沒有期限時不給 */
    expiresAt?: TimeInput;
}
/** 技能代碼 → 等級與效期 */
export type OperatorSkills = Record<string, OperatorSkill | number | undefined>;
export type QualificationItemStatus = 'ok' | 'expiring' | 'missing' | 'low' | 'expired';
export type QualificationStatus = 'ok' | 'warn' | 'blocked';
export interface QualificationItem {
    requirement: QualificationRequirement;
    status: QualificationItemStatus;
    /** 擋下上崗（必要且不合格） */
    blocking: boolean;
    /** 作業員目前等級（沒有時 0） */
    level: number;
    /** 需要的等級 */
    needed: number;
    /** 證照期限（epoch 毫秒；沒有時 null） */
    expiresAt: number | null;
    /** 距離到期幾天（無條件捨去；過期為負數；沒有期限時 null） */
    daysLeft: number | null;
}
export interface QualificationResult {
    status: QualificationStatus;
    items: QualificationItem[];
    /** 不合格且擋下的項目 */
    blocking: QualificationItem[];
    /** 提醒（快到期，或非必要項目不合格） */
    warnings: QualificationItem[];
}
export interface QualificationOptions {
    /** 現在時間（預設 Date.now()） */
    now?: number;
    /** 幾天內到期算「快到期」（預設 30） */
    warnDays?: number;
    /** 要求沒寫等級時要幾級（預設 3） */
    defaultLevel?: number;
}
/** 檢查一項要求 */
export declare function checkRequirement(skills: OperatorSkills, requirement: QualificationRequirement, options?: QualificationOptions): QualificationItem;
/** 檢查所有要求：有任何擋下的項目為 blocked，有提醒為 warn，否則 ok */
export declare function checkQualification(skills: OperatorSkills, requirements: QualificationRequirement[], options?: QualificationOptions): QualificationResult;
export {};
