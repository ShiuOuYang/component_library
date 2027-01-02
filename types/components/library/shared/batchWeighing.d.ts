/**
 * 配料秤重（ChptBatchWeighing）：一個配方有好幾種原料，依序掃原料確認拿對料，再秤到目標重量 ± 容差。
 *
 * 累加模式（cumulative）：所有原料倒進同一個容器，不每次扣重，這一種原料的淨重 = 秤上總重 − 前面已秤的總和。
 * 扣重模式（tare）：每種原料各自秤（秤已經扣好容器），讀值就是這一種的重量。
 * 所有函式都是純函式，不改動傳入的資料。
 */
export interface BatchIngredient {
    id: string;
    /** 原料名稱 */
    name: string;
    /** 料號：掃到的條碼要以它開頭 */
    code?: string;
    /** 目標重量 */
    target: number;
    /** 容差（絕對值，與重量同單位） */
    tolerance?: number;
    /** 容差（目標的百分比）；兩個都給時取比較嚴的 */
    tolerancePct?: number;
}
export interface BatchLine {
    ingredientId: string;
    /** 掃到的原料條碼（批號） */
    lot?: string;
    /** 這一種原料的淨重 */
    net: number;
    /** 時間（epoch 毫秒） */
    at: number;
}
export type BatchWeightStatus = 'empty' | 'under' | 'ok' | 'over';
export type BatchMode = 'cumulative' | 'tare';
/** 這一種原料的上下限 */
export declare function ingredientLimits(ing: BatchIngredient): {
    min: number;
    max: number;
};
/** 判定重量；小於 1% 目標視為還沒放料 */
export declare function batchWeightStatus(net: number | null, ing: BatchIngredient): BatchWeightStatus;
/** 已秤的總重 */
export declare function batchTotal(lines: readonly BatchLine[]): number;
/** 從秤上讀值算出目前這一種原料的淨重 */
export declare function currentNet(gross: number, lines: readonly BatchLine[], mode: BatchMode): number;
export interface BatchProgress {
    /** 目前要秤的原料；全部完成為 null */
    current: BatchIngredient | null;
    index: number;
    done: number;
    complete: boolean;
    /** 配方目標總重、已秤總重 */
    targetTotal: number;
    weighedTotal: number;
}
/** 依配方順序，第一種還沒秤的就是目前這一種 */
export declare function batchProgress(ingredients: readonly BatchIngredient[], lines: readonly BatchLine[]): BatchProgress;
/** 預設的料號比對：去掉空白、不分大小寫，條碼以料號開頭 */
export declare function matchesMaterial(code: string, ing: BatchIngredient): boolean;
