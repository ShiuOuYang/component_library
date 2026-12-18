/**
 * 堆高機負載換算：標牌額定荷重是在額定荷重中心（常見 500 mm）量得的；
 * 貨物重心比額定中心遠時，可用荷重依力矩平衡下降：Q × (c + d) ÷ (實際中心 + d)，
 * d 為前輪軸到貨叉垂直面的距離；不給 d 時用 Q × c ÷ 實際中心（較保守）。
 * 揚升高度超過標牌高度時，依減額表取較小值；附屬具會扣重量並把荷重中心往前推。
 */

export interface FlDerate {
  /** 揚升高度上限（mm） */
  height: number
  /** 這個高度以內的額定荷重（kg，在額定荷重中心） */
  load: number
}

export interface FlAttachment {
  id: string
  name: string
  /** 附屬具重量（kg），從可用荷重扣除 */
  weight: number
  /** 荷重中心往前推的距離（mm） */
  centerShift: number
}

export interface FlTruck {
  id: string
  name: string
  /** 標牌額定荷重（kg） */
  ratedLoad: number
  /** 額定荷重中心（mm） */
  ratedCenter?: number
  /** 前輪軸到貨叉垂直面（mm） */
  axleToFace?: number
  /** 減額表（依高度由低到高）；超過最後一級為不可揚升 */
  derate?: FlDerate[]
  attachments?: FlAttachment[]
}

export interface FlLift {
  /** 貨物重量（kg） */
  weight: number
  /** 貨物重心到貨叉垂直面的距離（mm） */
  center: number
  /** 揚升高度（mm） */
  height?: number
  attachment?: string
}

export interface FlResult {
  /** 這個高度的額定荷重（減額後） */
  base: number
  /** 實際荷重中心（含附屬具前推） */
  center: number
  /** 可用荷重（kg，取整數） */
  capacity: number
  /** 使用率，取三位小數 */
  utilization: number
  /** 揚升高度超過減額表 */
  tooHigh: boolean
}

export interface FlRecord {
  id: string
  at: number
  truck: string
  truckName: string
  weight: number
  center: number
  height: number
  attachment?: string
  capacity: number
  utilization: number
  by?: string
}

export type FlRejectKind = 'noTruck' | 'noWeight' | 'noCenter' | 'tooHigh' | 'overload'

/** 依揚升高度取額定荷重；超過減額表最高一級回傳 0 */
export function flBaseLoad(truck: FlTruck, height = 0): number {
  const table = truck.derate?.length ? [...truck.derate].sort((a, b) => a.height - b.height) : null
  if (!table) return truck.ratedLoad
  const row = table.find((r) => height <= r.height)
  return row ? Math.min(row.load, truck.ratedLoad) : 0
}

/** 換算可用荷重 */
export function flCapacity(truck: FlTruck, lift: FlLift): FlResult {
  const c = truck.ratedCenter ?? 500
  const att = truck.attachments?.find((a) => a.id === lift.attachment)
  const center = Math.max(0, lift.center) + (att?.centerShift ?? 0)
  const base = flBaseLoad(truck, lift.height ?? 0)
  const d = truck.axleToFace
  let cap = base
  if (center > c) cap = d !== undefined ? (base * (c + d)) / (center + d) : (base * c) / center
  cap = Math.max(0, Math.floor(cap - (att?.weight ?? 0)))
  return {
    base,
    center,
    capacity: cap,
    utilization: cap > 0 ? Math.round((Math.max(0, lift.weight) / cap) * 1000) / 1000 : lift.weight > 0 ? Infinity : 0,
    tooHigh: base === 0,
  }
}

/** 搬運前檢查 */
export function checkFlLift(truck: FlTruck | undefined, lift: FlLift): FlRejectKind | null {
  if (!truck) return 'noTruck'
  if (!Number.isFinite(lift.weight) || lift.weight <= 0) return 'noWeight'
  if (!Number.isFinite(lift.center) || lift.center <= 0) return 'noCenter'
  const r = flCapacity(truck, lift)
  if (r.tooHigh) return 'tooHigh'
  if (lift.weight > r.capacity) return 'overload'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個紀錄編號：FL-年月日-流水號 */
export function nextFlId(records: readonly FlRecord[], at = Date.now()): string {
  const dt = new Date(at)
  const prefix = `FL-${pad(dt.getFullYear() % 100)}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
