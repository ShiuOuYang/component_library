/**
 * GanttChart 的純函式：時間解析、任務整理、時間軸分層、文字寬度估算
 *
 * 抽出來是為了能直接測 —— 這些都是不看畫面就能判斷對錯的邏輯。
 */
import * as d3 from 'd3';
import { type ChptLocale } from '../../shared/locale';
export { estimateTextWidth, readableTextColor } from './chartText';
/** 一天的毫秒數 */
export declare const DAY = 86400000;
/** 時間值是否為「只有日期」的字串 */
export declare function isDateOnly(value: unknown): boolean;
/**
 * 把任務的時間值轉成毫秒；不合法時回傳 NaN。
 *
 * 🔧 'YYYY-MM-DD' 交給 Date.parse 會被當成 UTC 午夜 —— 在台灣變成早上 8 點，
 *    整條任務往右偏 8 小時、日格線也對不齊。只有日期的字串一律當成本地時間的午夜。
 */
export declare function parseTime(value: unknown): number;
/** 一列（泳道） */
export interface GanttRowDef {
    value: string;
    label: string;
}
/** 整理後的任務 */
export interface GanttTask {
    /** 在原始資料中的索引 */
    index: number;
    key: string;
    row: string;
    label: string;
    start: number;
    /** 長條結束的時間點（只寫日期且 inclusiveEndDate 時是隔天 00:00） */
    end: number;
    /** 給人看的結束時間（只寫日期且 inclusiveEndDate 時就是那一天，不是隔天） */
    displayEnd: number;
    /** 0～1；沒有給進度時為 null */
    progress: number | null;
    status: string;
    milestone: boolean;
}
export interface NormalizeOptions {
    keyField: string;
    keyFn: ((datum: Record<string, any>, index: number) => string) | null;
    rowField: string;
    labelField: string;
    startField: string;
    endField: string;
    progressField: string;
    statusField: string;
    milestoneField: string;
    /** 結束時間只寫日期時，算到那一天結束 */
    inclusiveEndDate: boolean;
}
/**
 * 把原始資料整理成任務清單。
 *
 * - 開始時間不合法的任務略過（回傳 skipped 筆數，讓呼叫端知道有資料沒畫出來）
 * - 沒有結束時間、或 milestoneField 為真 → 里程碑（畫成菱形）
 * - 結束早於開始 → 兩者互換（畫成負寬度什麼都看不到，更難發現資料錯誤）
 * - 沒有列欄位的任務自成一列（以任務名稱為列名）
 */
export declare function normalizeTasks(rows: Record<string, any>[], o: NormalizeOptions): {
    tasks: GanttTask[];
    skipped: number;
};
/**
 * 決定列的順序。
 * 有給 rows 時照給的順序（資料裡有、清單沒列到的列接在後面，不會讓任務消失）；
 * 沒給時照資料第一次出現的順序。
 */
export declare function buildRows(tasks: GanttTask[], rows: Array<string | number | {
    value: string | number;
    label?: string;
}> | null): GanttRowDef[];
/** 任務的時間範圍（含兩端外推）；沒有任務時以 today 為中心前後一週 */
export declare function timeExtent(tasks: GanttTask[], padRatio: number, today: number): [number, number];
/** 時間軸的上下兩層 */
export interface TimeTiers {
    /** 下層（主要刻度）的格式 */
    lowerFormat: (d: Date) => string;
    /** 上層（較大單位）的區間與格式；刻度已經是年時沒有上層 */
    upper: {
        interval: d3.CountableTimeInterval;
        format: (d: Date) => string;
    } | null;
}
/**
 * 依刻度間距決定兩層時間軸的單位：
 * 小時刻度 → 上層是日期；日刻度 → 上層是月；月刻度 → 上層是年；年刻度 → 只有一層。
 * d3 預設的多尺度格式是英文（"October"、"Wed 07"），這裡改用語系檔的格式（繁中：「2026 年 10 月」）。
 */
export declare function timeTiers(step: number, locale?: ChptLocale): TimeTiers;
/** 上層時間軸的一段（例如「2026 年 10 月」） */
export interface UpperSegment {
    start: number;
    end: number;
    label: string;
}
/** 把畫面範圍切成上層單位的區段；兩端的區段截到畫面範圍內 */
export declare function upperSegments(domain: [number, number], tiers: TimeTiers, limit?: number): UpperSegment[];
/** 期間的寫法（依語系）：繁中為 3 天 4 小時、2 小時 30 分、45 分 */
export declare function formatDuration(ms: number, locale?: ChptLocale): string;
/** 依列分組任務索引（列順序對應 rows） */
export declare function groupByRow(tasks: GanttTask[], rows: GanttRowDef[]): number[][];
/** 吸附設定：'auto' 依縮放程度自動選；數字是毫秒；null 不吸附 */
export type GanttSnap = 'auto' | 'minute' | 'hour' | 'day' | number | null;
/**
 * 吸附單位（毫秒；0 = 不吸附）。
 * auto：挑畫面上至少 8px 寬的最小單位 —— 看日的時候以天為單位，放大到小時就以 15 分、5 分為單位，
 * 滑鼠才拖得準（太細的單位一個像素就跳好幾格）。
 */
export declare function resolveSnap(snap: GanttSnap, msPerPx: number): number;
/** 位移量吸附（移動任務：保留原本的時刻，例如 08:00 開始的工單往後拖一天還是 08:00） */
export declare function snapDelta(dt: number, unit: number): number;
/**
 * 時間點吸附（拉長縮短：邊緣對齊整點、整天）。
 * 以本地時間對齊 —— 直接 Math.round(t / DAY) 會對齊 UTC 午夜，在台灣變成早上 8 點。
 */
export declare function snapEdge(t: number, unit: number): number;
/** 一條相依（前置任務 → 後續任務，完成才開始） */
export interface GanttLink {
    /** 前置任務在 tasks 中的索引 */
    from: number;
    /** 後續任務在 tasks 中的索引 */
    to: number;
}
/**
 * 整理相依關係：任務自己的前置欄位 + 另外給的清單。
 * 找不到的鍵、自己指向自己、重複的關係都略過。
 */
export declare function buildLinks(tasks: GanttTask[], rows: Record<string, any>[], dependencyField: string, extra: {
    from: string | number;
    to: string | number;
}[] | null): GanttLink[];
/**
 * 相依箭頭的路徑（直角折線）：從前置任務的右端出發，到後續任務的左端。
 * 後續任務在右邊夠遠時只轉一次彎；太近或在左邊時，先往右出去、走到兩列之間的縫，再繞回來。
 */
export declare function linkPath(x1: number, y1: number, x2: number, y2: number, rowHeight: number): string;
/**
 * 畫面範圍內的非工作日區段（連續的非工作日合併成一段）。
 * @param weekdays 非工作的星期（0 = 星期日）
 * @param holidays 假日（當天 00:00 的毫秒數）
 * @param limit 最多掃幾天（縮到看好幾年時不畫）
 */
export declare function nonWorkingRanges(domain: [number, number], weekdays: Set<number>, holidays: Set<number>, limit?: number): [number, number][];
/**
 * 關鍵路徑：決定最後完成時間的那一串任務
 * @description 從有相依關係的任務裡最晚結束的開始往回找，每一步取最晚結束的前置任務（就是它在決定開始時間；一樣晚的都算）
 * @returns 任務索引，依開始時間排；沒有相依關係時為空陣列
 */
export declare function ganttCriticalPath(tasks: readonly GanttTask[], links: readonly GanttLink[]): number[];
/**
 * 每個任務最多可以延後多久而不動到後續任務（毫秒；已經卡到時為 0）；沒有後續任務的不列
 * @param offTime 一段時間裡有多少非工作時間：前一個星期五做完、下一個星期一開始，其實沒有餘裕
 */
export declare function ganttSlack(tasks: readonly GanttTask[], links: readonly GanttLink[], offTime?: (start: number, end: number) => number): Map<number, number>;
/** 期限：任務是結束時間；只寫日期的里程碑（剛好 00:00）算到那一天結束，當天還不算逾期 */
export declare function ganttDue(task: GanttTask): number;
/** 逾期：過了期限還沒完成（進度不到 100%，狀態也不在 done 裡）；依期限由早到晚 */
export declare function ganttOverdue(tasks: readonly GanttTask[], now: number, done?: readonly string[]): number[];
export interface GanttConflict {
    /** 第幾列 */
    row: number;
    /** 先開始的任務 */
    first: number;
    /** 後開始、撞到前一個的任務 */
    second: number;
    /** 重疊的時間 */
    start: number;
    end: number;
}
/**
 * 同一列時間重疊的任務（同一台機台排了兩張工單）；里程碑不算
 * @param groups 每列的任務索引，依開始時間排
 */
export declare function ganttConflicts(tasks: readonly GanttTask[], groups: readonly (readonly number[])[]): GanttConflict[];
