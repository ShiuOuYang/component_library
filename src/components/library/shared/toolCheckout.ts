/**
 * 工具借還（ChptToolCheckout）：工具室或線邊工具櫃，刷人員卡、掃工具條碼借出；還的時候掃工具歸還。
 * 每件工具同時只能借給一個人；超過歸還期限算逾期。
 *
 * 所有函式都是純函式。
 */

export interface ToolItem {
  /** 工具條碼 */
  id: string
  name: string
  /** 分類，例如扭力扳手、量具 */
  category?: string
  /** 這件工具的借用期限（毫秒）；沒給時用元件的 loan-ms */
  loanMs?: number
}

export interface ToolLoan {
  id: string
  toolId: string
  /** 借用人工號 */
  borrower: string
  borrowerName?: string
  /** 借出時間（epoch 毫秒） */
  at: number
  /** 應還時間 */
  dueAt: number
  /** 歸還時間 */
  returnedAt?: number
  /** 歸還狀況 */
  condition?: 'ok' | 'damaged'
  /** 經手人（工具室管理員） */
  by?: string
}

export type ToolLoanState = 'out' | 'overdue' | 'returned'

const norm = (code: string): string => code.trim().toUpperCase()
const same = (a: string, b: string): boolean => norm(a) === norm(b)

export function findTool(tools: readonly ToolItem[], code: string): ToolItem | null {
  return tools.find((t) => same(t.id, code)) ?? null
}

/** 很多件要一起查名稱時用：照條碼排好一份，不用每一件都從頭找一次 */
export function toolNames(tools: readonly ToolItem[]): (id: string) => string {
  const names = new Map<string, string>()
  // 條碼重複時以前面的為準，跟 findTool 一樣
  for (const { id, name } of tools) if (!names.has(norm(id))) names.set(norm(id), name)
  return (id) => names.get(norm(id)) ?? id
}

/** 這件工具目前借出中的紀錄 */
export function activeLoan(loans: readonly ToolLoan[], toolId: string): ToolLoan | null {
  return loans.find((l) => l.returnedAt === undefined && same(l.toolId, toolId)) ?? null
}

/** 這個人目前借著的工具 */
export function loansOf(loans: readonly ToolLoan[], borrower: string): ToolLoan[] {
  return loans.filter((l) => l.returnedAt === undefined && same(l.borrower, borrower)).sort((a, b) => a.at - b.at)
}

export function loanState(loan: ToolLoan, now: number): ToolLoanState {
  if (loan.returnedAt !== undefined) return 'returned'
  return now > loan.dueAt ? 'overdue' : 'out'
}

/** 借出中的工具，逾期的在前，其次依應還時間 */
export function outstandingLoans(loans: readonly ToolLoan[], now: number): ToolLoan[] {
  return loans
    .filter((l) => l.returnedAt === undefined)
    .sort((a, b) => Number(now > b.dueAt) - Number(now > a.dueAt) || a.dueAt - b.dueAt)
}

export interface ToolSummary {
  total: number
  out: number
  overdue: number
  available: number
}

export function summarizeTools(tools: readonly ToolItem[], loans: readonly ToolLoan[], now: number): ToolSummary {
  // ✅ 借出中的先照工具排好：每件工具都從頭找一次的話，工具、紀錄越多越慢
  const active = new Map<string, ToolLoan>()
  for (const l of loans) if (l.returnedAt === undefined && !active.has(norm(l.toolId))) active.set(norm(l.toolId), l)
  let out = 0
  let overdue = 0
  for (const t of tools) {
    const loan = active.get(norm(t.id))
    if (!loan) continue
    out++
    if (now > loan.dueAt) overdue++
  }
  return { total: tools.length, out, overdue, available: tools.length - out }
}
