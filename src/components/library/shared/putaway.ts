/**
 * 上架 / 揀貨確認（ChptPutaway）：物品與儲位兩次掃描對上了才算完成。
 *
 * - 上架（item-first）：先掃物品 → 顯示該放的儲位 → 掃儲位確認
 * - 揀貨（location-first）：先掃儲位 → 顯示這裡要拿的東西 → 掃物品確認
 * 所有函式都回傳新的物件，不改動傳入的資料。
 */

export interface PutawayTask {
  id: string
  /** 物品條碼（料號、批號、棧板號） */
  item: string
  /** 該放 / 該拿的儲位 */
  location: string
  /** 顯示名稱 */
  name?: string
  qty?: number
  unit?: string
  done?: boolean
  doneAt?: number
  /** 實際放的儲位（改放別處時和 location 不同） */
  actualLocation?: string
}

/** 儲位與條碼比對用：去頭尾空白、轉大寫、拿掉空白 */
export function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '')
}

export function sameCode(a: string, b: string): boolean {
  return normalizeCode(a) === normalizeCode(b)
}

/** 依物品條碼找任務（先找未完成的） */
export function findTaskByItem(tasks: PutawayTask[], code: string): PutawayTask | undefined {
  return tasks.find((t) => !t.done && sameCode(t.item, code)) ?? tasks.find((t) => sameCode(t.item, code))
}

/** 這個儲位還沒完成的任務 */
export function openTasksAt(tasks: PutawayTask[], location: string): PutawayTask[] {
  return tasks.filter((t) => !t.done && sameCode(t.location, location))
}

/** 完成一個任務 */
export function completeTask(tasks: PutawayTask[], id: string, actualLocation: string, now: number = Date.now()): PutawayTask[] {
  return tasks.map((t) => (t.id === id ? { ...t, done: true, doneAt: now, actualLocation } : t))
}

/** 取消完成（放錯了重來） */
export function reopenTask(tasks: PutawayTask[], id: string): PutawayTask[] {
  return tasks.map((t) => {
    if (t.id !== id) return t
    const { done: _done, doneAt: _doneAt, actualLocation: _actual, ...rest } = t
    return rest
  })
}

/** 依儲位排序（字母數字自然排序，例如 A-02 在 A-10 前面），揀貨時照這個順序走 */
export function sortByLocation(tasks: PutawayTask[]): PutawayTask[] {
  return [...tasks].sort((a, b) => a.location.localeCompare(b.location, undefined, { numeric: true, sensitivity: 'base' }))
}
