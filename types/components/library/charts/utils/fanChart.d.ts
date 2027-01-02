export interface FanBand {
    /** 這一層的分位數，例如 [5, 95] */
    p: [number, number];
    lo: number;
    hi: number;
}
export interface FanPeriod {
    index: number;
    key: string;
    median: number | null;
    /** 由外到內（最寬的在前） */
    bands: FanBand[];
    /** 樣本數（由樣本計算時才有） */
    n: number | null;
    /** 實際值（有給 actualField 時） */
    actual: number | null;
    datum: Record<string, any>;
}
export interface FanOptions {
    xField: string;
    /** 每期原始樣本的欄位（數字陣列）；有給時分位數由樣本算 */
    samplesField?: string;
    /** 由樣本算時的分位數層（百分位），預設 [[5, 95], [25, 75]] */
    bands?: ReadonlyArray<readonly [number, number]>;
    /** 已算好的分位數欄位：每層 [下限欄位, 上限欄位]，順序同 bands */
    bandFields?: ReadonlyArray<readonly [string, string]>;
    medianField?: string;
    actualField?: string;
}
/** 已排序陣列的分位數（線性內插，p 為 0～100） */
export declare function quantileSorted(sorted: readonly number[], p: number): number | null;
export declare const DEFAULT_FAN_BANDS: ReadonlyArray<readonly [number, number]>;
/** 整理每一期；算不出中位數也沒有任何分位帶的期略過 */
export declare function fanPeriods(data: readonly Record<string, any>[], opts: FanOptions): FanPeriod[];
/** 數值軸範圍（含實際值與額外值）；上下各留 5% */
export declare function fanDomain(periods: readonly FanPeriod[], extra?: ReadonlyArray<number | null | undefined>): [number, number];
/** 實際值跑出最外層帶的期（above：高於上緣、below：低於下緣） */
export declare function fanOutside(periods: readonly FanPeriod[]): Array<{
    period: FanPeriod;
    side: 'above' | 'below';
}>;
/** 最外層帶最寬的一期（分布最散） */
export declare function widestFan(periods: readonly FanPeriod[]): FanPeriod | null;
/** 從 from 往 dir 方向找下一個跑出最外層帶的期（索引），到底後從另一端繼續；沒有時為 −1 */
export declare function nextFanOutside(periods: readonly FanPeriod[], from: number | null, dir: 1 | -1): number;
export interface FanCoverage {
    /** 這一層的分位數，例如 [5, 95] */
    p: [number, number];
    /** 有實際值也有這一層的期數 */
    n: number;
    /** 其中落在帶內（含邊緣）的期數 */
    inside: number;
    /** 實際比例、理論比例（0～1） */
    share: number;
    expected: number;
    /** narrow：落在帶內的明顯太少；wide：明顯太多；ok：看不出不同 */
    verdict: 'narrow' | 'wide' | 'ok';
}
/**
 * 帶子準不準：P5–P95 理論上應包住 90% 的實際值
 * 用二項檢定（兩端各 2.5%）判斷是不是明顯太窄或太寬；期數少時多半是 ok
 */
export declare function fanCoverage(periods: readonly FanPeriod[]): FanCoverage[];
export interface FanSpanSummary {
    periods: number;
    /** 段內中位數的平均；其他期的平均（選到全部時為 null） */
    median: number | null;
    restMedian: number | null;
    /** 最外層帶的平均寬度 */
    width: number | null;
    restWidth: number | null;
    /** 段內實際值跑出最外層帶的期數 */
    outside: number;
}
/** 一段期間（索引，含頭尾）與其他期比較：中位數、最外層帶的寬度；範圍不合理時為 null */
export declare function fanSpanSummary(periods: readonly FanPeriod[], from: number, to: number): FanSpanSummary | null;
