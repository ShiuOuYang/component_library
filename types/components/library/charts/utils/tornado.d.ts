/**
 * 龍捲風圖（單因子敏感度分析）的計算
 * - 每個變數各自調到偏低、偏高時，結果分別是多少（其餘變數維持基準）
 * - 擺幅 = |偏高結果 − 偏低結果|，依擺幅由大到小排，最上面就是最該管的變數
 * - 有目標值時，標出哪些變數單獨變動就可能讓結果越過目標
 */
export interface TornadoRow {
    /** 原始資料列索引 */
    index: number;
    label: string;
    /** 輸入偏低時的結果 */
    low: number;
    /** 輸入偏高時的結果 */
    high: number;
    /** 輸入值的顯示文字（沒有欄位時為空字串） */
    lowInput: string;
    highInput: string;
    min: number;
    max: number;
    swing: number;
    /** 占全部擺幅的比例（0～1） */
    share: number;
    /** 目標值落在 min～max 之間 */
    crossesTarget: boolean;
    datum: Record<string, any>;
}
export interface TornadoOptions {
    labelField: string;
    lowField: string;
    highField: string;
    lowInputField?: string;
    highInputField?: string;
    target?: number | null;
}
export type TornadoSort = 'swing' | 'none';
/** 整理資料；偏低或偏高不是數字的列略過 */
export declare function tornadoRows(data: readonly Record<string, any>[], o: TornadoOptions): TornadoRow[];
/** 依擺幅由大到小（同擺幅維持原順序）；none 時維持資料順序 */
export declare function sortTornado(rows: readonly TornadoRow[], sort?: TornadoSort): TornadoRow[];
/** 前 k 項占全部擺幅的比例 */
export declare function topShare(sorted: readonly TornadoRow[], k: number): number;
/** 橫軸範圍：包含所有結果、基準與目標，兩邊各留 5% */
export declare function tornadoDomain(rows: readonly TornadoRow[], baseline: number, target?: number | null): [number, number];
export interface TornadoCombined {
    /** 均方根合併：各變數互相獨立時的合理範圍 */
    rss: [number, number];
    /** 所有變數同時偏到對結果最低、最高的那一側 */
    worst: [number, number];
}
/** 全部變數同時變動的範圍；兩個方向分開算（偏低、偏高的影響不一定對稱） */
export declare function tornadoCombined(rows: readonly TornadoRow[], baseline: number): TornadoCombined;
export type TornadoSide = 'low' | 'high';
/** 試算：資料列索引 → 輸入偏低或偏高；沒列到的維持基準 */
export type TornadoScenario = Record<number, TornadoSide>;
/** 試算結果：基準加上各變數單獨的影響（不含交互作用）；沒有任何變數時為 null */
export declare function tornadoScenario(rows: readonly TornadoRow[], baseline: number, scenario: TornadoScenario): number | null;
/** 基準線左側（結果變低）或右側（結果變高）對應哪一種輸入；那一側沒有影響時為 null，兩種都在同一側時取影響大的 */
export declare function tornadoSideAt(r: TornadoRow, baseline: number, left: boolean): TornadoSide | null;
