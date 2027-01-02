/**
 * 穴位盤（ChptTrayMap）：托盤、治具、拼板、測試座等 rows × cols 的位置。
 *
 * 位置代號：列用字母（A、B … Z、AA …）或數字，欄用數字，例如 'A1'、'C12'；
 * 也可以用 'R1C1' 形式（rowLabels: 'number'）。
 * 狀態存成 { 位置代號: 狀態值 }，沒有的位置是空的。
 */
export type TrayTone = 'success' | 'danger' | 'warning' | 'info' | 'primary' | 'neutral';
export interface TrayStatus {
    value: string;
    label: string;
    /** 格子裡顯示的短字（預設用 label 的第一個字） */
    short?: string;
    tone?: TrayTone;
}
/** 位置代號 → 狀態值 */
export type TrayMarks = Record<string, string>;
export type TrayRowLabels = 'alpha' | 'number';
/** 填位順序：逐列、逐欄、蛇行（每列方向交替） */
export type TrayOrder = 'row' | 'column' | 'serpentine';
/** 0 → 'A'，25 → 'Z'，26 → 'AA' */
export declare function rowLetter(index: number): string;
/** 位置代號（row、col 從 0 開始） */
export declare function trayPosition(row: number, col: number, rowLabels?: TrayRowLabels): string;
/** 解析位置代號；格式不對回傳 null */
export declare function parseTrayPosition(id: string): {
    row: number;
    col: number;
} | null;
export interface TrayLayout {
    rows: number;
    cols: number;
    rowLabels?: TrayRowLabels;
    /** 沒有穴位的位置（缺角、治具挖空） */
    missing?: string[];
}
/** 依填位順序列出所有可用位置 */
export declare function trayOrder(layout: TrayLayout, order?: TrayOrder): string[];
/** 依順序找下一個空位；滿了回傳 null */
export declare function nextEmptyPosition(marks: TrayMarks, layout: TrayLayout, order?: TrayOrder): string | null;
export interface TraySummary {
    /** 可用位置數（扣掉 missing） */
    total: number;
    /** 有狀態的位置數 */
    marked: number;
    empty: number;
    /** 各狀態值的數量 */
    counts: Record<string, number>;
}
export declare function summarizeTray(marks: TrayMarks, layout: TrayLayout): TraySummary;
/** 設定一個位置（value 為空字串時清掉），回傳新的物件 */
export declare function setTrayMark(marks: TrayMarks, id: string, value: string): TrayMarks;
