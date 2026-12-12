/**
 * 化學品相容存放：放入儲櫃前檢查危害類別相容性、櫃子允許的類別與容量。
 */

export type ChemClass = 'flammable' | 'oxidizer' | 'acid' | 'base' | 'toxic' | 'waterReactive' | 'general'

export const CHEM_CLASSES: readonly ChemClass[] = ['flammable', 'oxidizer', 'acid', 'base', 'toxic', 'waterReactive', 'general']

/** 預設不可同櫃的類別組合 */
export const DEFAULT_CHEM_INCOMPATIBLE: readonly (readonly [ChemClass, ChemClass])[] = [
  ['flammable', 'oxidizer'],
  ['acid', 'base'],
  ['acid', 'waterReactive'],
  ['base', 'waterReactive'],
  ['oxidizer', 'waterReactive'],
]

export interface Chemical {
  /** 料號或條碼 */
  id: string
  name: string
  classes: ChemClass[]
  /** 每一容器的容量（公升） */
  volume: number
}

export interface ChemCabinet {
  id: string
  name: string
  /** 只允許這些類別；不給表示都可以 */
  allow?: ChemClass[]
  /** 容量上限（公升） */
  capacity: number
}

export interface ChemStock {
  id: string
  chemical: string
  cabinet: string
  /** 容器數；取出為負數 */
  qty: number
  at: number
  by?: string
}

export interface ChemConflict {
  /** 已在櫃裡的化學品 id */
  chemical: string
  /** 衝突的類別組合（[新放入的類別, 櫃內的類別]） */
  pair: [ChemClass, ChemClass]
}

export type ChemRejectKind = 'unknownChem' | 'noCabinet' | 'noQty' | 'notAllowed' | 'incompatible' | 'overCapacity' | 'notStored'

const norm = (s: string) => s.trim().toUpperCase()

export function findChemical(catalog: readonly Chemical[], code: string): Chemical | null {
  const c = norm(code)
  return catalog.find((x) => norm(x.id) === c) ?? null
}

function incompatible(a: ChemClass, b: ChemClass, pairs: readonly (readonly [ChemClass, ChemClass])[]): boolean {
  return pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
}

/** 放入這個櫃子會跟哪些已存放的化學品衝突 */
export function chemConflicts(
  chem: Chemical,
  cabinet: string,
  stock: readonly ChemStock[],
  catalog: readonly Chemical[],
  pairs: readonly (readonly [ChemClass, ChemClass])[] = DEFAULT_CHEM_INCOMPATIBLE,
): ChemConflict[] {
  const out: ChemConflict[] = []
  for (const s of chemOnHand(stock, cabinet)) {
    const other = catalog.find((c) => c.id === s.chemical)
    if (!other) continue
    for (const a of chem.classes) {
      const b = other.classes.find((x) => incompatible(a, x, pairs))
      if (b) {
        out.push({ chemical: other.id, pair: [a, b] })
        break
      }
    }
  }
  return out
}

/** 櫃子已用的容量（公升） */
export function chemCabinetLoad(cabinet: string, stock: readonly ChemStock[], catalog: readonly Chemical[]): number {
  let sum = 0
  for (const s of stock) {
    if (s.cabinet !== cabinet) continue
    const c = catalog.find((x) => x.id === s.chemical)
    if (c) sum += c.volume * s.qty
  }
  return Math.round(sum * 100) / 100
}

/** 放入前檢查 */
export function checkChemPlacement(
  chem: Chemical | null,
  cabinet: ChemCabinet | null,
  qty: number | null | undefined,
  stock: readonly ChemStock[],
  catalog: readonly Chemical[],
  pairs: readonly (readonly [ChemClass, ChemClass])[] = DEFAULT_CHEM_INCOMPATIBLE,
): ChemRejectKind | null {
  if (!chem) return 'unknownChem'
  if (!cabinet) return 'noCabinet'
  if (typeof qty !== 'number' || !Number.isInteger(qty) || qty <= 0) return 'noQty'
  if (cabinet.allow && !chem.classes.every((c) => cabinet.allow?.includes(c))) return 'notAllowed'
  if (chemConflicts(chem, cabinet.id, stock, catalog, pairs).length) return 'incompatible'
  if (chemCabinetLoad(cabinet.id, stock, catalog) + chem.volume * qty > cabinet.capacity + 1e-9) return 'overCapacity'
  return null
}

/** 可以放的櫃子；有限定類別的專用櫃排在前面 */
export function suggestChemCabinets(
  chem: Chemical,
  qty: number,
  cabinets: readonly ChemCabinet[],
  stock: readonly ChemStock[],
  catalog: readonly Chemical[],
  pairs: readonly (readonly [ChemClass, ChemClass])[] = DEFAULT_CHEM_INCOMPATIBLE,
): string[] {
  return cabinets
    .filter((c) => !checkChemPlacement(chem, c, qty, stock, catalog, pairs))
    .sort((a, b) => Number(!a.allow) - Number(!b.allow))
    .map((c) => c.id)
}

/** 依化學品與櫃子合計目前數量 */
export function chemOnHand(stock: readonly ChemStock[], cabinet: string): { chemical: string; qty: number }[] {
  const map = new Map<string, number>()
  for (const s of stock) if (s.cabinet === cabinet) map.set(s.chemical, (map.get(s.chemical) ?? 0) + s.qty)
  return [...map].filter(([, q]) => q > 0).map(([chemical, qty]) => ({ chemical, qty }))
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個存放紀錄編號：CS-年月日-流水號 */
export function nextChemStockId(stock: readonly ChemStock[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `CS-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const s of stock) if (s.id.startsWith(prefix)) n = Math.max(n, Number(s.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}

/** 取出前檢查 */
export function checkChemRemoval(chem: Chemical | null, cabinet: ChemCabinet | null, qty: number | null | undefined, stock: readonly ChemStock[]): ChemRejectKind | null {
  if (!chem) return 'unknownChem'
  if (!cabinet) return 'noCabinet'
  if (typeof qty !== 'number' || !Number.isInteger(qty) || qty <= 0) return 'noQty'
  const have = chemOnHand(stock, cabinet.id).find((x) => x.chemical === chem.id)?.qty ?? 0
  if (have < qty) return 'notStored'
  return null
}
