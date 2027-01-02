/**
 * 條碼掃描槍偵測（純函式，ChptScanInput 用）
 *
 * 掃描槍對電腦來說就是一個鍵盤：把條碼一個字一個字「打」進來，最後送出 Enter（或 Tab）。
 * 跟人手打的差別只有速度 —— 掃描槍每個字間隔約 5～30ms（藍牙槍可能到 40ms），
 * 人再快也要 80ms 以上。所以用「平均按鍵間隔」判斷，另外容許一次較長的停頓
 * （部分掃描槍在前綴碼與內容之間會頓一下）。
 */
export type ScanSource = 'scanner' | 'manual';
export interface ScanTimingOptions {
    /** 平均按鍵間隔不超過這個值（ms）才算掃描槍 */
    maxInterval: number;
    /** 少於這麼多字無法判斷（一兩個字的間隔不具代表性），一律算手動 */
    minLength: number;
}
export declare const DEFAULT_SCAN_TIMING: ScanTimingOptions;
/**
 * 依按鍵時間判斷這次輸入是掃描槍還是手打。
 * @param timestamps 每個字元按下的時間（ms，遞增）
 */
export declare function classifyKeystrokes(timestamps: readonly number[], options?: Partial<ScanTimingOptions>): ScanSource;
/** 這個按鍵事件是不是「打出一個字」（排除 Shift、方向鍵、組合鍵…） */
export declare function isCharacterKey(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>): boolean;
/** 焦點所在的元素可以輸入文字嗎（全頁接收模式下，這些元素收到的按鍵不攔截） */
export declare function isEditableTarget(target: EventTarget | null): boolean;
/**
 * 全頁接收的緩衝區：焦點不在輸入框時，把快速連續的按鍵收集起來，Enter 時判斷是不是掃描。
 * 兩個字之間隔太久（人在按快捷鍵）就從頭開始收集。
 */
export declare class ScanBuffer {
    private readonly resetAfter;
    private chars;
    private times;
    constructor(resetAfter: number);
    push(char: string, time: number): void;
    get value(): string;
    get timestamps(): readonly number[];
    /** 最後一個字之後過了多久（沒有字時為 Infinity） */
    idleSince(time: number): number;
    clear(): void;
}
