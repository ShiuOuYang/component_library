/**
 * 載具綁定（ChptCarrierBind）：產品放上治具、托盤或周轉箱時，把序號綁到載具上；
 * 後段站別掃載具就知道上面有哪些產品，下線或清空時解綁。
 *
 * 一個序號同時只能綁在一個載具上；載具有容量上限。所有函式都是純函式。
 */

export interface Carrier {
  /** 載具條碼 */
  id: string
  label?: string
  /** 容量；沒給時用元件的 capacity */
  capacity?: number
}

export interface CarrierBinding {
  id: string
  carrier: string
  serial: string
  at: number
  /** 解綁時間 */
  unboundAt?: number
  by?: string
}

export type BindRejectKind = 'full' | 'duplicate' | 'elsewhere'

function norm(s: string): string {
  return s.trim().toUpperCase()
}

/** 載具上目前綁著的序號，先綁的在前 */
export function carrierContents(bindings: readonly CarrierBinding[], carrier: string): CarrierBinding[] {
  const c = norm(carrier)
  return bindings.filter((b) => b.unboundAt === undefined && norm(b.carrier) === c).sort((a, b) => a.at - b.at)
}

/** 序號目前綁在哪個載具；沒有回傳 null */
export function carrierOfSerial(bindings: readonly CarrierBinding[], serial: string): CarrierBinding | null {
  const s = norm(serial)
  return bindings.find((b) => b.unboundAt === undefined && norm(b.serial) === s) ?? null
}

/** 能不能把序號綁到這個載具；capacity 為 0 表示不限 */
export function checkBind(bindings: readonly CarrierBinding[], carrier: string, serial: string, capacity: number): BindRejectKind | null {
  const at = carrierOfSerial(bindings, serial)
  if (at) return norm(at.carrier) === norm(carrier) ? 'duplicate' : 'elsewhere'
  if (capacity > 0 && carrierContents(bindings, carrier).length >= capacity) return 'full'
  return null
}

/** 解綁：把符合條件的綁定加上 unboundAt，回傳新的陣列與被解綁的紀錄 */
export function unbindWhere(
  bindings: readonly CarrierBinding[],
  match: (b: CarrierBinding) => boolean,
  at: number,
): { next: CarrierBinding[]; removed: CarrierBinding[] } {
  const removed: CarrierBinding[] = []
  const next = bindings.map((b) => {
    if (b.unboundAt !== undefined || !match(b)) return b
    const u = { ...b, unboundAt: at }
    removed.push(u)
    return u
  })
  return { next, removed }
}

export interface CarrierSummary {
  /** 有東西的載具數 */
  carriers: number
  /** 綁著的序號數 */
  serials: number
}

export function summarizeCarriers(bindings: readonly CarrierBinding[]): CarrierSummary {
  const set = new Set<string>()
  let serials = 0
  for (const b of bindings) {
    if (b.unboundAt !== undefined) continue
    set.add(norm(b.carrier))
    serials++
  }
  return { carriers: set.size, serials }
}
