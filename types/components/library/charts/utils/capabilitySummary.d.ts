/**
 * 多特性製程能力總覽：一次計算幾十個量測特性的 Cpk / Ppk，依能力分級與排序。
 *
 * - 指標本身沿用 computeCapability（Cp / Cpk 用組內標準差，Pp / Ppk 用整體標準差）
 * - 信賴區間用 Bissell 近似：Ĉpk ± z·√(1 / (9n) + Ĉpk² / (2(n − 1)))
 * - 分級（預設門檻 1.0 / 1.33 / 1.67）：incapable < 1.0 ≤ marginal < 1.33 ≤ acceptable < 1.67 ≤ capable
 */
import { type CapabilityResult } from './spc';
export interface CapabilityChar {
    id: string;
    label: string;
    values: number[];
    lsl?: number | null;
    usl?: number | null;
    /** 組內標準差的子組大小（預設 1：移動全距） */
    subgroupSize?: number;
    /** 分組（例如工站、零件） */
    group?: string;
    unit?: string;
}
export type CapabilityIndexKind = 'cpk' | 'ppk';
export type CapabilityLevel = 'capable' | 'acceptable' | 'marginal' | 'incapable' | 'na';
export interface CapabilityRow {
    char: CapabilityChar;
    result: CapabilityResult;
    /** 選用的指標值（Cpk 或 Ppk）；無法計算時為 null */
    value: number | null;
    lo: number | null;
    hi: number | null;
    level: CapabilityLevel;
}
/** 指標的信賴區間（Bissell）；n < 2 或指標為 null 時回傳 null */
export declare function capabilityInterval(index: number | null, n: number, confidence?: number): {
    lo: number;
    hi: number;
} | null;
export declare function capabilityLevel(value: number | null, thresholds?: [number, number, number]): CapabilityLevel;
export declare function summarizeCapability(chars: CapabilityChar[], opts?: {
    index?: CapabilityIndexKind;
    confidence?: number;
    thresholds?: [number, number, number];
}): CapabilityRow[];
/** 各等級的特性數 */
export declare function capabilityCounts(rows: CapabilityRow[]): Record<CapabilityLevel, number>;
export interface CapabilityGap {
    /**
     * 怎麼改善最直接：
     * met 已達標、center 只要把平均移到規格中心、both 置中之後還要縮小變異、
     * sigma 縮小變異（單邊規格，或平均已經在中心）、outside 單邊規格而且平均在規格外（縮小變異沒有用）
     */
    action: 'met' | 'center' | 'both' | 'sigma' | 'outside';
    target: number;
    /** 指標用的標準差（Cpk 組內、Ppk 整體） */
    sigma: number;
    /** 平均要移動多少才到規格中心；單邊規格為 null */
    shift: number | null;
    /** 置中後的指標值；單邊規格為 null */
    centered: number | null;
    /** 達標需要的標準差（both 時是置中之後的）；不需要縮小或縮小也沒用時為 null */
    sigmaNeeded: number | null;
}
/** 離目標還差多少：先看置中夠不夠，不夠再算標準差要降到多少；指標無法計算時回傳 null */
export declare function capabilityGap(row: CapabilityRow, target: number, kind?: CapabilityIndexKind): CapabilityGap | null;
