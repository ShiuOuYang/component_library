/**
 * 出貨點交（ChptShipmentCheck）：依出貨單逐項點交，掃每一箱的標籤累加數量；
 * 料號不在出貨單上、同一箱掃兩次、超過出貨數量都會擋下，全部到齊才算完成。
 *
 * 所有函式都是純函式。
 */

export interface ShipmentLine {
  part: string
  name?: string
  /** 出貨數量 */
  qty: number
  unit?: string
}

export interface CartonLabel {
  /** 箱號 */
  carton: string
  part: string
  qty: number
}

export interface ShipmentScan {
  id: string
  carton: string
  part: string
  qty: number
  at: number
  by?: string
}

export type ShipmentLineStatus = 'pending' | 'partial' | 'done' | 'over'

export interface ShipmentLineProgress {
  line: ShipmentLine
  scanned: number
  cartons: number
  status: ShipmentLineStatus
}

export interface ShipmentSummary {
  lines: number
  doneLines: number
  required: number
  scanned: number
  /** 每一項都剛好到齊 */
  complete: boolean
}

export type ShipmentRejectKind = 'unreadable' | 'part' | 'duplicate' | 'over'

function norm(s: string): string {
  return s.trim().toUpperCase()
}

/** 預設的箱標籤解析：`箱號|料號|數量`（也接受 ; 或逗號）；數量要是正數 */
export function parseCartonLabel(code: string): CartonLabel | null {
  const [carton, part, qtyText] = code.split(/[|;,]/).map((s) => s.trim())
  const qty = Number(qtyText)
  if (!carton || !part || !Number.isFinite(qty) || qty <= 0) return null
  return { carton, part, qty }
}

function lineStatus(scanned: number, required: number): ShipmentLineStatus {
  if (scanned === 0) return 'pending'
  if (scanned < required) return 'partial'
  return scanned === required ? 'done' : 'over'
}

export function shipmentProgress(lines: readonly ShipmentLine[], scans: readonly ShipmentScan[]): ShipmentLineProgress[] {
  return lines.map((line) => {
    let scanned = 0
    let cartons = 0
    for (const s of scans) {
      if (norm(s.part) !== norm(line.part)) continue
      scanned += s.qty
      cartons++
    }
    return { line, scanned, cartons, status: lineStatus(scanned, line.qty) }
  })
}

export function summarizeShipment(lines: readonly ShipmentLine[], scans: readonly ShipmentScan[]): ShipmentSummary {
  const progress = shipmentProgress(lines, scans)
  const doneLines = progress.filter((p) => p.status === 'done').length
  return {
    lines: lines.length,
    doneLines,
    required: lines.reduce((n, l) => n + l.qty, 0),
    scanned: progress.reduce((n, p) => n + p.scanned, 0),
    complete: lines.length > 0 && doneLines === lines.length,
  }
}

/** 掃一箱前的檢查：料號不在出貨單上、箱號已掃過、會超過出貨數量（allowOver 時不擋） */
export function checkCarton(
  lines: readonly ShipmentLine[],
  scans: readonly ShipmentScan[],
  label: CartonLabel | null,
  allowOver = false,
): ShipmentRejectKind | null {
  if (!label) return 'unreadable'
  const line = lines.find((l) => norm(l.part) === norm(label.part))
  if (!line) return 'part'
  if (scans.some((s) => norm(s.carton) === norm(label.carton))) return 'duplicate'
  if (!allowOver) {
    const scanned = scans.filter((s) => norm(s.part) === norm(line.part)).reduce((n, s) => n + s.qty, 0)
    if (scanned + label.qty > line.qty) return 'over'
  }
  return null
}
