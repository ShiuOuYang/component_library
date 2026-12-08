/**
 * scanSequence - 防錯掃描序列的判斷邏輯（ChptScanSequence 使用，也可單獨用在其他畫面）
 *
 * 組裝、包裝、出貨前依清單逐一掃描料件 / 標籤：掃錯料、順序錯、重複掃都擋下來。
 */

export interface ScanSequenceItem {
  /** 唯一識別 */
  key: string
  /** 顯示名稱（料號、品名） */
  label: string
  /** 比對規則：完全相同的字串、正規表示式或函式 */
  match: string | RegExp | ((code: string) => boolean)
  /** 需要掃幾次（預設 1；例如同一料號要放 4 顆） */
  qty?: number
  /** 補充說明（位置、規格） */
  description?: string
}

/** 每個項目已掃到的條碼，key → codes */
export type ScanSequenceRecord = Record<string, string[]>

export type ScanSequenceRejectReason = 'unknown' | 'order' | 'duplicate' | 'done'

export type ScanSequenceResult =
  | { ok: true; item: ScanSequenceItem; record: ScanSequenceRecord; complete: boolean }
  | { ok: false; reason: ScanSequenceRejectReason; item: ScanSequenceItem | null; expected: ScanSequenceItem | null }

export interface ScanSequenceOptions {
  /** 必須依清單順序掃描（預設 true） */
  ordered?: boolean
  /** 同一個條碼可以掃多次（預設 false：序號類條碼重複就擋） */
  allowDuplicate?: boolean
}

const need = (item: ScanSequenceItem): number => Math.max(1, Math.floor(item.qty ?? 1))

/** 條碼是否符合項目的規則 */
export function matchScanItem(item: ScanSequenceItem, code: string): boolean {
  const m = item.match
  if (typeof m === 'function') return !!m(code)
  if (m instanceof RegExp) {
    m.lastIndex = 0
    return m.test(code)
  }
  return m === code
}

/** 某項目已掃幾次 */
export function scannedCount(record: ScanSequenceRecord, item: ScanSequenceItem): number {
  return record[item.key]?.length ?? 0
}

/** 項目是否已掃完 */
export function isScanItemDone(record: ScanSequenceRecord, item: ScanSequenceItem): boolean {
  return scannedCount(record, item) >= need(item)
}

/** 下一個要掃的項目（依清單順序第一個未完成的）；全部完成時為 null */
export function nextScanItem(items: readonly ScanSequenceItem[], record: ScanSequenceRecord): ScanSequenceItem | null {
  return items.find((item) => !isScanItemDone(record, item)) ?? null
}

/** 完成的次數與總次數（qty 加總） */
export function scanSequenceProgress(items: readonly ScanSequenceItem[], record: ScanSequenceRecord): { done: number; total: number } {
  let done = 0
  let total = 0
  for (const item of items) {
    const n = need(item)
    total += n
    done += Math.min(n, scannedCount(record, item))
  }
  return { done, total }
}

/**
 * 判斷一筆掃描：符合就回傳新的紀錄（不修改傳入的 record），不符合回傳原因。
 * - unknown：不符合清單上任何項目
 * - order：符合清單上的項目，但不是現在該掃的（ordered 時）
 * - duplicate：同一個條碼已經掃過
 * - done：符合的項目都已掃完
 */
export function applyScan(
  items: readonly ScanSequenceItem[],
  record: ScanSequenceRecord,
  rawCode: string,
  options: ScanSequenceOptions = {},
): ScanSequenceResult {
  const code = String(rawCode ?? '').trim()
  const ordered = options.ordered !== false
  const expected = nextScanItem(items, record)
  const matching = code ? items.filter((item) => matchScanItem(item, code)) : []

  if (!matching.length) return { ok: false, reason: 'unknown', item: null, expected }

  if (!options.allowDuplicate) {
    const used = items.find((item) => record[item.key]?.includes(code))
    if (used) return { ok: false, reason: 'duplicate', item: used, expected }
  }

  let target: ScanSequenceItem | undefined
  if (ordered) {
    if (expected && matching.includes(expected)) target = expected
    else {
      const open = matching.find((item) => !isScanItemDone(record, item))
      return open
        ? { ok: false, reason: 'order', item: open, expected }
        : { ok: false, reason: 'done', item: matching[0], expected }
    }
  } else {
    target = matching.find((item) => !isScanItemDone(record, item))
    if (!target) return { ok: false, reason: 'done', item: matching[0], expected }
  }

  const next: ScanSequenceRecord = { ...record, [target.key]: [...(record[target.key] ?? []), code] }
  return { ok: true, item: target, record: next, complete: nextScanItem(items, next) === null }
}
