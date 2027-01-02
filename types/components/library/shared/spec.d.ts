/**
 * 規格判定：量測值對照規格下限（LSL）、目標值、規格上限（USL）
 *
 * specStatus(10.02, { lsl: 9.9, usl: 10.1, target: 10 })          // 'ok'
 * specStatus(10.09, { lsl: 9.9, usl: 10.1 }, { warnBand: 0.1 })    // 'warn'：距上限不到公差的 10%
 * specStatus(10.12, { lsl: 9.9, usl: 10.1 })                       // 'high'
 *
 * 只有單邊規格（例如拉力 ≥ 50）也可以；有目標值時以「目標到界限」當公差算警戒區。
 */
export interface SpecLimits {
    /** 規格下限 */
    lsl?: number | null;
    /** 規格上限 */
    usl?: number | null;
    /** 目標值（中心值） */
    target?: number | null;
}
/** ok 合格、warn 合格但接近界限、low 低於下限、high 超出上限、none 沒有值或沒有規格 */
export type SpecStatus = 'ok' | 'warn' | 'low' | 'high' | 'none';
export interface SpecStatusOptions {
    /** 界限內側多寬算「接近界限」，為公差的比例（預設 0.1；0 不判定警戒） */
    warnBand?: number;
}
/** 整理規格：去掉不是數字的值，上下限寫反時對調 */
export declare function normalizeSpec(limits: SpecLimits): {
    lsl: number | null;
    usl: number | null;
    target: number | null;
};
/** 公差寬度：雙邊為 USL − LSL；單邊有目標值時為目標到界限的距離；否則 0 */
export declare function specTolerance(limits: SpecLimits): number;
/** 量測值的判定 */
export declare function specStatus(value: number | null | undefined, limits: SpecLimits, options?: SpecStatusOptions): SpecStatus;
/** 判定是否不合格 */
export declare function isSpecNg(status: SpecStatus): boolean;
/**
 * 量表的顯示範圍：規格兩側各留 `padding`（公差的比例，預設 0.25）。
 * 單邊規格沒有目標值時，以界限值的一半（至少 1）當寬度。
 */
export declare function specDomain(limits: SpecLimits, padding?: number): [number, number];
