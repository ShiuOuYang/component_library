/**
 * 鍵值對的工具（ChptKeyValueEditor 用，也可單獨使用）
 *
 * - parseKeyValueText：把貼上的多行文字拆成鍵值對，每行一組，`key=value`、`key: value`、`key<Tab>value` 都可以
 *   （從 Excel 複製兩欄、從 .env / .ini / HTTP 標頭貼上）
 * - toKeyValueObject / fromKeyValueObject：陣列與物件互轉（送 API 時常常要物件）
 */

export interface KeyValueItem {
  key: string
  value: string
}

/** 每行一組；空白行略過；沒有分隔符號的行只有 key */
export function parseKeyValueText(text: string): KeyValueItem[] {
  const out: KeyValueItem[] = []
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    // 第一個 Tab 優先（Excel 的兩欄），其次是第一個 = 或 :
    const tab = line.indexOf('\t')
    const m = tab >= 0 ? null : /^([^=:]+?)\s*[=:]\s*(.*)$/.exec(line)
    if (tab >= 0) out.push({ key: line.slice(0, tab).trim(), value: line.slice(tab + 1).trim() })
    else if (m) out.push({ key: m[1].trim(), value: m[2] })
    else out.push({ key: line, value: '' })
  }
  return out
}

/** 陣列 → 物件；空的 key 略過，重複的 key 以後面的為準 */
export function toKeyValueObject(items: readonly KeyValueItem[] | null | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const it of items ?? []) {
    const k = it.key.trim()
    if (k) out[k] = it.value
  }
  return out
}

/** 物件 → 陣列；非字串的值轉成字串（null / undefined 變空字串） */
export function fromKeyValueObject(obj: Readonly<Record<string, unknown>> | null | undefined): KeyValueItem[] {
  return Object.entries(obj ?? {}).map(([key, v]) => ({ key, value: v === null || v === undefined ? '' : String(v) }))
}

/** 重複的 key（去頭尾空白、不分大小寫時可設 ignoreCase）→ 這些列的索引 */
export function duplicateKeyIndexes(items: readonly KeyValueItem[], ignoreCase = false): Set<number> {
  const seen = new Map<string, number[]>()
  items.forEach((it, i) => {
    const k = ignoreCase ? it.key.trim().toLowerCase() : it.key.trim()
    if (!k) return
    const list = seen.get(k)
    if (list) list.push(i)
    else seen.set(k, [i])
  })
  const out = new Set<number>()
  for (const list of seen.values()) if (list.length > 1) list.forEach((i) => out.add(i))
  return out
}
