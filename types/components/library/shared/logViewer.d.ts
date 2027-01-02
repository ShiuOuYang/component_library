/**
 * 設備日誌（ChptLogViewer）的解析、搜尋與輸出
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';
export declare const LOG_LEVELS: LogLevel[];
export interface LogEntry {
    id?: string | number;
    /** 時間（ISO 字串、毫秒或 Date） */
    time: string | number | Date;
    level: LogLevel;
    message: string;
    /** 來源（機台、模組、執行緒） */
    source?: string;
}
/**
 * 解析一行文字日誌。認得常見格式：
 *   2026-11-21 08:30:01.123 [WARN] (SMT-02) 吸嘴真空低
 *   2026-11-21T08:30:01Z ERROR SMT-02: 卡料
 * 認不出等級時當作 info；認不出時間時 time 為 null（呼叫端可用收到的時間代替）。
 */
export declare function parseLogLine(line: string): {
    time: string | null;
    level: LogLevel;
    source?: string;
    message: string;
};
export interface LogMatcher {
    /** 這段文字符不符合（沒有搜尋條件時永遠符合） */
    test: (text: string) => boolean;
    /** 文字拆成「符合 / 不符合」片段，用來標示關鍵字 */
    segments: (text: string) => Array<{
        text: string;
        match: boolean;
    }>;
    /** /.../ 寫法的正規式有錯時的訊息 */
    error: string | null;
    active: boolean;
}
/**
 * 搜尋條件：一般文字（不分大小寫）；寫成 /pattern/flags 時當正規式。
 * 正規式寫錯時 error 有訊息，並退回當一般文字搜尋 —— 不要打到一半整個清單變空。
 */
export declare function compileSearch(query: string): LogMatcher;
/** 依等級與搜尋篩選（搜尋比對訊息與來源） */
export declare function filterLogs(entries: LogEntry[], levels: LogLevel[] | null, matcher: LogMatcher): LogEntry[];
export declare function countLevels(entries: LogEntry[]): Record<LogLevel, number>;
export declare const toDate: (t: LogEntry["time"]) => Date;
/** 時間 → HH:mm:ss.SSS（本地時間）；無效時間為空字串 */
export declare function formatLogTime(t: LogEntry['time']): string;
/** 一筆 → 一行文字（複製、下載用）：ISO 時間 [LEVEL] (source) message */
export declare function formatLogLine(e: LogEntry): string;
