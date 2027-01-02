/**
 * 紙箱堆疊強度：以 McKee 簡化公式估算抗壓強度 BCT = 5.87 × ECT × √(厚度 × 周長)（N；ECT 單位 N/mm = kN/m，厚度與周長 mm），
 * 再乘上存放天數、相對溼度、堆疊方式、懸空等環境係數得有效強度，與上方紙箱重量 × 安全係數比較，求最多可堆幾層。
 * 環境係數為常用經驗值，實際以試驗為準；有實測 BCT 時可直接輸入。
 */
export type StackPattern = 'column' | 'interlock';
export interface StackInput {
    /** 箱長、箱寬 mm */
    length: number;
    width: number;
    /** 紙板厚度 mm */
    caliper: number;
    /** 邊壓強度 kN/m */
    ect: number;
    /** 實測抗壓強度 N（有值時不用公式） */
    measuredBct?: number;
    /** 每箱毛重 kg */
    weight: number;
    /** 預計堆疊層數（含最底層） */
    layers: number;
    /** 存放天數 */
    days?: number;
    /** 相對溼度 % */
    humidity?: number;
    pattern?: StackPattern;
    /** 箱子懸空超出棧板 */
    overhang?: boolean;
    /** 安全係數 */
    safety?: number;
}
export interface StackFactors {
    days: number;
    humidity: number;
    pattern: number;
    overhang: number;
}
export interface StackResult {
    /** 抗壓強度 N */
    bct: number;
    factors: StackFactors;
    /** 有效強度 N */
    effective: number;
    /** 最底層承受的重量 N（上方 layers − 1 箱） */
    load: number;
    /** 有效強度 ÷ 承重；只有一層時為 Infinity */
    ratio: number;
    /** 最多可堆層數 */
    maxLayers: number;
    pass: boolean;
}
export type StackRejectKind = 'noBox' | 'noBoard' | 'noWeight' | 'noLayers';
/** 環境係數 */
export declare function stackFactors(input: Pick<StackInput, 'days' | 'humidity' | 'pattern' | 'overhang'>): StackFactors;
/** McKee 抗壓強度 N */
export declare function mckeeBct(ect: number, caliper: number, length: number, width: number): number;
/** 計算堆疊結果 */
export declare function stackStrength(input: StackInput): StackResult;
/** 計算前檢查 */
export declare function checkStackInput(input: Partial<StackInput>): StackRejectKind | null;
export interface StackRecord {
    id: string;
    at: number;
    sku: string;
    input: StackInput;
    result: StackResult;
    by?: string;
}
/** 下一個評估編號：SS-年月日-流水號 */
export declare function nextStackId(records: readonly StackRecord[], at?: number): string;
