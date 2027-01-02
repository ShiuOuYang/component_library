export interface GageRow {
    part: string | number;
    operator: string;
    value: number;
}
export interface AnovaRow {
    source: 'part' | 'operator' | 'interaction' | 'repeatability' | 'total';
    df: number;
    ss: number;
    ms: number | null;
    f: number | null;
    p: number | null;
}
export interface GageComponent {
    source: 'grr' | 'repeatability' | 'reproducibility' | 'operator' | 'interaction' | 'part' | 'total';
    variance: number;
    sd: number;
    /** 研究變異 = k × σ */
    studyVar: number;
    /** 變異數占總變異數的百分比 */
    contribution: number;
    /** σ 占總 σ 的百分比 */
    pctStudyVar: number;
    /** k × σ 占公差的百分比（沒給公差時為 null） */
    pctTolerance: number | null;
}
export type GageVerdict = 'acceptable' | 'marginal' | 'unacceptable';
export interface GageCell {
    part: string;
    operator: string;
    values: number[];
    mean: number;
    range: number;
}
export interface GageResult {
    parts: string[];
    operators: string[];
    /** 每格（零件 × 作業員）的次數；不平衡時取最少的次數，多的捨去 */
    trials: number;
    /** 有格子的次數不一樣（多的已捨去） */
    trimmed: boolean;
    grandMean: number;
    cells: GageCell[];
    /** 含交互作用的 ANOVA 表 */
    anova: AnovaRow[];
    /** 交互作用併入誤差後的 ANOVA 表（交互作用顯著時為 null） */
    anovaReduced: AnovaRow[] | null;
    interactionP: number | null;
    interactionPooled: boolean;
    components: GageComponent[];
    /** 可分辨的類別數（≥ 5 為佳） */
    ndc: number;
    /** 判定用的百分比（%Tolerance 或 %StudyVar） */
    grrPercent: number;
    basis: 'studyVar' | 'tolerance';
    verdict: GageVerdict;
    /** R 管制圖（每格的全距） */
    rBar: number;
    rLimits: {
        ucl: number;
        lcl: number;
    };
    /** X̄ 管制圖（每格的平均） */
    xLimits: {
        ucl: number;
        lcl: number;
    };
    partMeans: Map<string, number>;
    operatorMeans: Map<string, number>;
}
export interface GageOptions {
    /** 公差（USL − LSL），給了才算 %Tolerance */
    tolerance?: number | null;
    /** 研究變異倍數（6 或 5.15） */
    multiplier?: number;
    /** 交互作用 p 值大於它就併入誤差 */
    interactionAlpha?: number;
    /** 判定依據：auto = 有公差用 %Tolerance，否則 %StudyVar */
    basis?: 'auto' | 'studyVar' | 'tolerance';
}
export type GageError = 'empty' | 'parts' | 'operators' | 'trials' | 'missing';
/** F 分配右尾機率 P(F > f) */
export declare function fPValue(f: number, df1: number, df2: number): number | null;
/** 判定：< 10% 可接受、10～30% 視用途而定、> 30% 不可接受 */
export declare function gageVerdict(pct: number): GageVerdict;
export declare function analyzeGage(rows: readonly GageRow[], o?: GageOptions): {
    result: GageResult | null;
    error: GageError | null;
};
/** 落在 X̄ 管制界限外的比例（Gage R&R 的 X̄ 圖要大多數點在界限外，代表量測能分辨零件） */
export declare function outsideFraction(res: GageResult): number;
