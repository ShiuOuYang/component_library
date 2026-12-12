/**
 * containerLedger - 周轉箱收發（ChptContainerLedger 使用，也可在後端做同樣的計算）
 *
 * 周轉箱、塑膠棧板、料架等可回收容器跟著貨送到客戶或供應商，之後要收回；
 * 依每一筆發出 / 收回算出每個往來對象手上還有幾個（結餘），收回超過結餘時提醒。
 */

export interface ContainerType {
  /** 容器條碼 / 代號 */
  code: string
  name: string
}

export interface ContainerPartner {
  id: string
  name: string
}

export type ContainerMoveKind = 'out' | 'in'

export interface ContainerMove {
  id: string
  /** 容器代號 */
  type: string
  /** 往來對象 id */
  partner: string
  kind: ContainerMoveKind
  qty: number
  /** 時間（epoch 毫秒） */
  at: number
  /** 單號（出貨單、收貨單） */
  doc?: string
  by?: string
}

export interface ContainerBalance {
  partner: string
  type: string
  out: number
  in: number
  /** 在對方手上的數量 = 發出 − 收回 */
  balance: number
}

const norm = (s: string): string => s.trim().toUpperCase()

/** 依條碼找容器（不分大小寫） */
export function findContainerType(types: readonly ContainerType[], code: string): ContainerType | null {
  const key = norm(code)
  return types.find((t) => norm(t.code) === key) ?? null
}

/** 每個往來對象、每種容器的結餘（依第一次出現的順序） */
export function containerBalances(moves: readonly ContainerMove[]): ContainerBalance[] {
  const map = new Map<string, ContainerBalance>()
  for (const m of moves) {
    const key = `${m.partner}\u0000${norm(m.type)}`
    const b = map.get(key) ?? { partner: m.partner, type: m.type, out: 0, in: 0, balance: 0 }
    if (m.kind === 'out') b.out += m.qty
    else b.in += m.qty
    b.balance = b.out - b.in
    map.set(key, b)
  }
  return [...map.values()]
}

/** 某往來對象某種容器的結餘 */
export function partnerBalance(moves: readonly ContainerMove[], partner: string, type: string): number {
  const key = norm(type)
  return moves.filter((m) => m.partner === partner && norm(m.type) === key).reduce((n, m) => n + (m.kind === 'out' ? m.qty : -m.qty), 0)
}

/** 收回前的檢查：收回數量超過對方手上的結餘 */
export function checkContainerReturn(moves: readonly ContainerMove[], partner: string, type: string, qty: number): 'over' | null {
  return qty > partnerBalance(moves, partner, type) ? 'over' : null
}

/** 每種容器全部在外的數量 */
export function totalOutstanding(moves: readonly ContainerMove[]): { type: string; balance: number }[] {
  const map = new Map<string, { type: string; balance: number }>()
  for (const b of containerBalances(moves)) {
    const key = norm(b.type)
    const e = map.get(key) ?? { type: b.type, balance: 0 }
    e.balance += b.balance
    map.set(key, e)
  }
  return [...map.values()]
}
