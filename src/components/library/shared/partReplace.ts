/**
 * 維修換件（ChptPartReplace）：維修站掃產品序號 → 選位置 → 掃拆下的舊零件 → 掃換上的新零件。
 * 新零件要符合該位置的料號規則，且不能是用過的序號（裝過或拆下過）；舊零件要和紀錄裡裝在該位置的一致。
 *
 * 所有函式都是純函式。
 */

export interface PartPosition {
  /** 位置代號，例如 U12、BAT */
  id: string
  /** 顯示名稱 */
  label?: string
  /** 新零件序號規則：* 代表任意字元，不分大小寫，例如 'BAT-*'；沒給不檢查 */
  pattern?: string
}

export interface PartReplacement {
  id: string
  /** 產品序號 */
  serial: string
  /** 位置代號 */
  position: string
  /** 拆下的舊零件序號 */
  oldPart: string
  /** 換上的新零件序號 */
  newPart: string
  at: number
  /** 維修原因 */
  reason?: string
  /** 維修人員 */
  by?: string
}

export type PartRejectKind = 'pattern' | 'used' | 'same' | 'oldMismatch'

function norm(s: string): string {
  return s.trim().toUpperCase()
}

/** 序號是否符合規則（* 為萬用字元，整串比對，不分大小寫） */
export function matchPartPattern(code: string, pattern?: string): boolean {
  if (!pattern) return true
  const re = new RegExp(
    '^' +
      norm(pattern)
        .split('*')
        .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('.*') +
      '$',
  )
  return re.test(norm(code))
}

/** 這台產品的換件紀錄，舊到新 */
export function replacementsOf(history: readonly PartReplacement[], serial: string): PartReplacement[] {
  const sn = norm(serial)
  return history.filter((r) => norm(r.serial) === sn).sort((a, b) => a.at - b.at)
}

/** 依紀錄，目前裝在這個位置的零件序號；沒換過回傳 null */
export function currentPart(history: readonly PartReplacement[], serial: string, position: string): string | null {
  const pos = norm(position)
  const list = replacementsOf(history, serial).filter((r) => norm(r.position) === pos)
  return list.length ? list[list.length - 1]!.newPart : null
}

/** 這個零件序號是否用過（曾經裝上或拆下） */
export function partUsed(history: readonly PartReplacement[], part: string): boolean {
  const p = norm(part)
  return history.some((r) => norm(r.newPart) === p || norm(r.oldPart) === p)
}

/** 舊零件是否和紀錄一致；紀錄裡沒有這個位置時一律通過 */
export function checkOldPart(history: readonly PartReplacement[], serial: string, position: string, oldPart: string): boolean {
  const cur = currentPart(history, serial, position)
  return cur === null || norm(cur) === norm(oldPart)
}

/** 新零件檢查：和舊零件相同、不符合規則、已用過 */
export function checkNewPart(
  history: readonly PartReplacement[],
  position: PartPosition,
  oldPart: string,
  newPart: string,
): PartRejectKind | null {
  if (norm(newPart) === norm(oldPart)) return 'same'
  if (!matchPartPattern(newPart, position.pattern)) return 'pattern'
  if (partUsed(history, newPart)) return 'used'
  return null
}
