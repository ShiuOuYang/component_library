/**
 * cartonPack — 裝箱計算
 *
 * 逐一掃描產品序號裝進箱子，一箱裝滿 capacity 個就封箱、開下一箱。
 * 同一時間只有一個開著的箱子（清單裡最後一個沒封的）；沒有開著的箱子時，下一個序號會開新箱。
 */

export interface Carton {
  /** 箱號 */
  id: string
  /** 箱內序號（依裝入順序） */
  units: string[]
  /** 已封箱 */
  closed: boolean
  /** 封箱時間（epoch 毫秒） */
  closedAt?: number
}

/** 序號在哪一箱 */
export function findUnitCarton(cartons: readonly Carton[], code: string): { carton: Carton; index: number } | null {
  for (const carton of cartons) {
    const index = carton.units.indexOf(code)
    if (index >= 0) return { carton, index }
  }
  return null
}

/** 目前開著的箱子 */
export function openCarton(cartons: readonly Carton[]): Carton | null {
  for (let i = cartons.length - 1; i >= 0; i--) if (!cartons[i].closed) return cartons[i]
  return null
}

/** 總件數 */
export function packedCount(cartons: readonly Carton[]): number {
  return cartons.reduce((n, c) => n + c.units.length, 0)
}

export interface PackResult {
  cartons: Carton[]
  /** 裝進去的箱子 */
  carton: Carton
  /** 這次裝滿而封箱 */
  closed: boolean
  /** 開了新箱 */
  opened: boolean
}

/**
 * 裝一個序號（不檢查重複，請先用 findUnitCarton）。回傳新的箱子清單（不改原本的）。
 * newId(index) 產生新箱號（index 從 1 開始）
 */
export function packUnit(
  cartons: readonly Carton[],
  code: string,
  options: { capacity: number; newId: (index: number) => string; autoClose?: boolean; now?: number },
): PackResult {
  const list = cartons.map((c) => ({ ...c, units: [...c.units] }))
  let carton = openCarton(list)
  let opened = false
  if (!carton) {
    carton = { id: options.newId(list.length + 1), units: [], closed: false }
    list.push(carton)
    opened = true
  }
  carton.units.push(code)
  let closed = false
  if ((options.autoClose ?? true) && options.capacity > 0 && carton.units.length >= options.capacity) {
    carton.closed = true
    carton.closedAt = options.now ?? Date.now()
    closed = true
  }
  return { cartons: list, carton, closed, opened }
}
