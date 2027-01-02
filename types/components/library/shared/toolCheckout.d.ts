/**
 * 工具借還（ChptToolCheckout）：工具室或線邊工具櫃，刷人員卡、掃工具條碼借出；還的時候掃工具歸還。
 * 每件工具同時只能借給一個人；超過歸還期限算逾期。
 *
 * 所有函式都是純函式。
 */
export interface ToolItem {
    /** 工具條碼 */
    id: string;
    name: string;
    /** 分類，例如扭力扳手、量具 */
    category?: string;
    /** 這件工具的借用期限（毫秒）；沒給時用元件的 loan-ms */
    loanMs?: number;
}
export interface ToolLoan {
    id: string;
    toolId: string;
    /** 借用人工號 */
    borrower: string;
    borrowerName?: string;
    /** 借出時間（epoch 毫秒） */
    at: number;
    /** 應還時間 */
    dueAt: number;
    /** 歸還時間 */
    returnedAt?: number;
    /** 歸還狀況 */
    condition?: 'ok' | 'damaged';
    /** 經手人（工具室管理員） */
    by?: string;
}
export type ToolLoanState = 'out' | 'overdue' | 'returned';
export declare function findTool(tools: readonly ToolItem[], code: string): ToolItem | null;
/** 很多件要一起查名稱時用：照條碼排好一份，不用每一件都從頭找一次 */
export declare function toolNames(tools: readonly ToolItem[]): (id: string) => string;
/** 這件工具目前借出中的紀錄 */
export declare function activeLoan(loans: readonly ToolLoan[], toolId: string): ToolLoan | null;
/** 這個人目前借著的工具 */
export declare function loansOf(loans: readonly ToolLoan[], borrower: string): ToolLoan[];
export declare function loanState(loan: ToolLoan, now: number): ToolLoanState;
/** 借出中的工具，逾期的在前，其次依應還時間 */
export declare function outstandingLoans(loans: readonly ToolLoan[], now: number): ToolLoan[];
export interface ToolSummary {
    total: number;
    out: number;
    overdue: number;
    available: number;
}
export declare function summarizeTools(tools: readonly ToolItem[], loans: readonly ToolLoan[], now: number): ToolSummary;
