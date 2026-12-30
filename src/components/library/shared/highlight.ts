/**
 * 關鍵字標示：把文字依關鍵字切段（純函式，不碰 DOM）
 */

export interface HighlightPart {
  text: string
  match: boolean
  /** 符合的是第幾個關鍵字（依呼叫時的順序；不符合的段落為 -1），給多色標示用 */
  keyword: number
}

export interface HighlightOptions {
  /** 區分大小寫（預設不分） */
  caseSensitive?: boolean
  /**
   * 整字比對：關鍵字開頭 / 結尾是英數字時，前後不可緊接英數字（SPC 不會標到 SPCX）。
   * 中文沒有空白斷詞，以中文開頭 / 結尾的一側不受限制。
   */
  wholeWord?: boolean
  /** 字串查詢以空白拆成多個關鍵字（搜尋框常用） */
  splitWords?: boolean
}

/** @internal 照字面比對：. * ? 這些不當成正規式的符號 */
export const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const ASCII_WORD = /[A-Za-z0-9_]/

/** 正規化關鍵字：去頭尾空白、去空字串、去重複（不分大小寫時以小寫判斷重複） */
export function normalizeKeywords(query: string | readonly string[] | null | undefined, options: HighlightOptions = {}): string[] {
  if (query == null) return []
  const raw = typeof query === 'string' ? (options.splitWords ? query.split(/\s+/) : [query]) : [...query]
  const seen = new Set<string>()
  const out: string[] = []
  for (const k of raw) {
    const t = String(k ?? '').trim()
    if (!t) continue
    const id = options.caseSensitive ? t : t.toLocaleLowerCase()
    if (seen.has(id)) continue
    seen.add(id)
    out.push(t)
  }
  return out
}

/**
 * 建立比對用的正規式；沒有關鍵字時回傳 null。
 * 長的關鍵字排前面，「SMT 線」與「SMT」同時出現時優先標整段。
 */
function buildPattern(keywords: string[], options: HighlightOptions): { re: RegExp; order: number[] } | null {
  if (!keywords.length) return null
  const order = keywords.map((k, i) => ({ k, i })).sort((a, b) => b.k.length - a.k.length || a.i - b.i)
  const alts = order.map(({ k }) => {
    let body = `(${escapeRegExp(k)})`
    if (options.wholeWord) {
      if (ASCII_WORD.test(k[0])) body = `(?<![A-Za-z0-9_])${body}`
      if (ASCII_WORD.test(k[k.length - 1])) body = `${body}(?![A-Za-z0-9_])`
    }
    return body
  })
  // order：第 n 個捕獲群組 → 原本的關鍵字索引
  return { re: new RegExp(alts.join('|'), options.caseSensitive ? 'gu' : 'giu'), order: order.map((o) => o.i) }
}

/**
 * 把 text 依關鍵字切段。相鄰的不符合段落會合併；沒有任何符合時回傳一段原文。
 *
 * @example splitHighlight('SMT-L3 回焊爐溫度異常', ['回焊', '異常'])
 * // → [{ text: 'SMT-L3 ', match: false }, { text: '回焊', match: true, keyword: 0 }, ...]
 */
export function splitHighlight(text: string | number | null | undefined, query: string | readonly string[] | null | undefined, options: HighlightOptions = {}): HighlightPart[] {
  const str = text == null ? '' : String(text)
  const keywords = normalizeKeywords(query, options)
  const pattern = str ? buildPattern(keywords, options) : null
  if (!pattern) return str ? [{ text: str, match: false, keyword: -1 }] : []
  const { re, order } = pattern
  const out: HighlightPart[] = []
  let last = 0
  for (const m of str.matchAll(re)) {
    const at = m.index ?? 0
    if (!m[0]) continue
    if (at > last) out.push({ text: str.slice(last, at), match: false, keyword: -1 })
    let group = 0
    while (group < order.length && m[group + 1] === undefined) group++
    out.push({ text: m[0], match: true, keyword: order[group] ?? 0 })
    last = at + m[0].length
  }
  if (last < str.length) out.push({ text: str.slice(last), match: false, keyword: -1 })
  return out.length ? out : [{ text: str, match: false, keyword: -1 }]
}

/** 符合的次數（不切段，給「找到 N 筆」之類的計數用） */
export function countHighlight(text: string | number | null | undefined, query: string | readonly string[] | null | undefined, options: HighlightOptions = {}): number {
  return splitHighlight(text, query, options).filter((p) => p.match).length
}

/** 文字是否含任一關鍵字（沒有關鍵字時視為符合，方便直接拿來過濾清單） */
export function matchesHighlight(text: string | number | null | undefined, query: string | readonly string[] | null | undefined, options: HighlightOptions = {}): boolean {
  if (!normalizeKeywords(query, options).length) return true
  return countHighlight(text, query, options) > 0
}
