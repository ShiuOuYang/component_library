/**
 * StateTimeline（機台狀態時間軸）的純函式：整理狀態紀錄、依像素合併、統計稼動率
 *
 * 狀態紀錄是「實際發生過的事」：同一台機台在同一時間只會有一個狀態，
 * 紀錄常常只有開始時間（下一筆開始就是這一筆結束），而且量很大（一台一天幾百筆）。
 */
/** 狀態的定義 */
export interface StateDef {
    /** 資料中的狀態值 */
    value: string;
    /** 圖例與提示框顯示的文字（預設同 value） */
    label?: string;
    color: string;
    /**
     * 同一個像素裡有好幾種狀態時，優先畫哪一種（數字大的優先）。
     * 預設故障最高 —— 一天的畫面裡 30 秒的停機只佔不到一個像素，用「時間最長」來決定顏色會被運轉蓋掉
     */
    priority?: number;
}
/** 一段狀態 */
export interface StateSegment {
    /** 第幾列（機台） */
    row: number;
    state: string;
    start: number;
    end: number;
    /** 原始資料 */
    datum: Record<string, any>;
    /** 結束時間是推算的（下一筆的開始，或「現在」） */
    openEnded: boolean;
}
export interface NormalizeStateOptions {
    rowField: string;
    stateField: string;
    startField: string;
    /** 沒有結束欄位、或某一筆沒有結束時間：用同一台的下一筆開始時間 */
    endField?: string | null;
    /** 每台最後一筆沒有結束時間時，畫到這裡（通常是現在）；NaN 時丟掉這一筆 */
    openEnd: number;
    /** 列的順序（機台代號）；沒列到的機台依出現順序接在後面 */
    rows?: string[];
}
export interface NormalizedStates {
    rows: string[];
    /** 每列的狀態段，依開始時間排序、互不重疊 */
    byRow: StateSegment[][];
    /** 時間不合法而略過的筆數 */
    skipped: number;
}
/**
 * 整理狀態紀錄：依機台分列、依開始時間排序、補上結束時間、切掉重疊的部分。
 * 重疊時以後開始的那筆為準（前一筆在它開始時結束）—— 狀態紀錄重疊通常是前一筆沒有正確關閉。
 */
export declare function normalizeStates(data: Record<string, any>[], o: NormalizeStateOptions): NormalizedStates;
/** 第一個 end > t 的段落索引（段落依時間排序且不重疊） */
export declare function firstEndingAfter(segments: StateSegment[], t: number): number;
/** 時間 t 所在的段落；沒有時回傳 null */
export declare function segmentAt(segments: StateSegment[], t: number): StateSegment | null;
/** 依像素合併後的一段（同一種狀態連續的像素） */
export interface PixelRun {
    x0: number;
    x1: number;
    state: string;
}
/**
 * 把一列的狀態段依像素合併：每個像素只畫一種狀態，相鄰同狀態的像素併成一段。
 * 不論資料有幾萬筆，一列最多畫「寬度」個矩形。
 *
 * 一個像素裡有好幾種狀態時，先比 priority、再比佔的時間；
 * 像素裡沒有紀錄的時間超過一半時留白（資料缺口要看得出來）。
 *
 * @param domain 可見的時間範圍
 * @param width 繪圖區寬度（px）
 */
export declare function rasterizeRow(segments: StateSegment[], domain: [number, number], width: number, priorityOf: (state: string) => number): PixelRun[];
/**
 * 某個像素範圍 [ta, tb) 裡，決定這個像素顏色的那一段（提示框要說明「這一格紅色是哪一次停機」）：
 * 先比 priority，再比在這個範圍裡佔的時間。
 */
export declare function dominantSegment(segments: StateSegment[], ta: number, tb: number, priorityOf: (state: string) => number): StateSegment | null;
/** 一台機台在統計區間內的統計 */
export interface StateSummary {
    row: string;
    /** 各狀態的累計時間（毫秒，只算統計區間內的部分） */
    durations: Record<string, number>;
    /** 有紀錄的時間 */
    covered: number;
    /** 稼動率的分母：有紀錄的時間扣掉不計入的狀態（例如計畫保養）；為 0 時稼動率是 null */
    planned: number;
    /** 稼動率 = 運轉時間 ÷ 分母（0～1） */
    utilization: number | null;
    /** 停機（downStates）的累計時間 */
    downTime: number;
    /** 停機次數（連續的停機段算一次） */
    downCount: number;
    /** 最長的一次停機 */
    longestDown: {
        start: number;
        end: number;
        state: string;
    } | null;
    /** 平均修復時間 = 停機時間 ÷ 次數 */
    mttr: number | null;
    /** 平均故障間隔 = 運轉時間 ÷ 停機次數 */
    mtbf: number | null;
}
export interface SummaryOptions {
    /** 算「運轉」的狀態 */
    runStates: string[];
    /** 算「停機」的狀態 */
    downStates: string[];
    /** 不列入稼動率分母的狀態（例如計畫保養、休息時間） */
    excludeStates: string[];
}
/** 統計一台機台在 [t0, t1] 內的狀態時間、稼動率與停機 */
export declare function summarizeRow(row: string, segments: StateSegment[], window: [number, number], o: SummaryOptions): StateSummary;
/** 某個狀態在各列的累計時間 */
export interface StateRankRow {
    row: string;
    /** 累計時間（毫秒） */
    duration: number;
    /** 占該列有紀錄時間的比例 */
    share: number;
}
/** 依某個狀態的累計時間由多到少排列各列（沒有出現的列不列出） */
export declare function stateRanking(summaries: readonly StateSummary[], state: string): StateRankRow[];
/** 一列的各狀態時間與比例 */
export interface StateShare {
    state: string;
    duration: number;
    share: number;
}
/** 一列的狀態分布，依時間由多到少 */
export declare function rowStateBreakdown(summary: StateSummary): StateShare[];
