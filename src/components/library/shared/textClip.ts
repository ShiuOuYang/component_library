/**
 * 估算文字寬度、依可用寬度截斷（不量字型：給 SVG 標籤用，jsdom 與 SSR 沒有 measureText）
 */

/** 半形字元約佔幾個字高：Arial、Inter、Segoe UI 裡取寬的，寧可多估一點；沒列的（數字、標點、小寫）是 0.6 */
const ASCII_EM = new Float64Array(128).fill(0.6)
for (const [chars, em] of [['@W%', 1], ['Mm', 0.9], ['w', 0.8], ['CDGHNOQRU', 0.75], ['ABEFJKLPSTVXYZ', 0.67], ['_', 0.55], ['Ifijlrt', 0.35], [' ', 0.3]] as const)
  for (const ch of chars) ASCII_EM[ch.charCodeAt(0)] = em

/** 中日韓全形字、箭頭、圖形符號、「…」「—」「‰」：在中文字型裡是一個字高 */
const FULL_WIDTH = /[\u2014\u2026\u2030\u203B\u2100-\u214F\u2160-\u21FF\u2460-\u27BF\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]|[\u{10000}-\u{10FFFF}]/u

/**
 * 文字約多寬（px），`size` 是字級
 * 🔧 原本每個英數都算 0.6 個字高（或固定 6.5px），大寫的代號（SMT_LINE_02）實際寬一到兩成，會被圖的邊緣切掉
 */
export function textWidth(text: string, size = 12): number {
  let em = 0
  for (const ch of text) {
    const code = ch.charCodeAt(0)
    em += code < 128 ? ASCII_EM[code] : FULL_WIDTH.test(ch) ? 1 : 0.6
  }
  return em * size
}

export interface ClipTextOptions {
  /** 字級（px），預設 12 */
  size?: number
  /** 至少留多少（中文一個字算 2、英數算 1），預設 2：再窄也至少留一個中文字或兩個英數 */
  min?: number
}

/** 放得下就照寫，放不下留得下的前綴並補「…」 */
export function clipText(text: string, px: number, { size = 12, min = 2 }: ClipTextOptions = {}): string {
  const full = textWidth(text, size)
  if (full <= px) return text
  // 🔧 「…」也要算進去，原本會超出一個字
  const room = px - size
  let width = 0
  let units = 0
  let out = ''
  for (const ch of text) {
    width += textWidth(ch, size)
    units += FULL_WIDTH.test(ch) ? 2 : 1
    if (width > room && units > min) break
    out += ch
  }
  // 截短了沒有比較窄就不截
  return textWidth(out, size) + size < full ? `${out}…` : text
}

/** 留後面：「…REFLOW_1」 */
function clipStart(text: string, px: number, size: number): string {
  if (textWidth(text, size) <= px) return text
  const chars = Array.from(text)
  let room = px - size
  let from = chars.length
  while (from > 0 && (room -= textWidth(chars[from - 1], size)) >= 0) from--
  return `…${chars.slice(from).join('').trimStart()}`
}

/** 前後都留一點：「SMT…W_1」 */
function clipMiddle(text: string, px: number, size: number): string {
  const chars = Array.from(text)
  let room = (px - size) * 0.4
  let to = 0
  while (to < chars.length && (room -= textWidth(chars[to], size)) >= 0) to++
  const head = chars.slice(0, to).join('').trimEnd()
  return head + clipStart(chars.slice(to).join(''), px - textWidth(head, size), size)
}

/** 每個名稱的開頭，有幾個字跟別的名稱一樣 */
function sharedStart(names: readonly string[]): Map<string, number> {
  const sorted = [...new Set(names)].sort().map((s) => ({ s, chars: Array.from(s) }))
  const same = (a: string[], b: string[] = []) => {
    const n = a.findIndex((ch, i) => ch !== b[i])
    return n < 0 ? a.length : n
  }
  // ✅ 排序後只要跟前後兩個比
  return new Map(sorted.map(({ s, chars }, i) => [s, Math.max(same(chars, sorted[i - 1]?.chars), same(chars, sorted[i + 1]?.chars))]))
}

/**
 * 一組名稱（同一欄、同一條軸）一起截短：平常留前面，跟 `clipText` 一樣。
 * 🔧 現場的代號常常前面都一樣（SMT_LINE_02_REFLOW_1～6），留前面會全部變成同樣的字、分不出是哪一個：
 *   這些改留後面（「…REFLOW_1」）；後面也一樣就留有差別的那一段（「…-01…」），或前後都留一點（「SMT…W_1」）
 * @param px 可以用多寬；每個名稱不一樣時給陣列
 */
export function clipNames(names: readonly string[], px: number | readonly number[], { size = 12, min = 2 }: ClipTextOptions = {}): string[] {
  const room = (i: number) => (typeof px === 'number' ? px : px[i])
  const ends = names.map((s, i) => clipText(s, room(i), { size, min }))
  if (ends.every((t, i) => t === names[i])) return ends
  const length = (s: string) => Array.from(s).length
  const start = sharedStart(names)
  // 看得到的開頭，也是別的名稱的開頭
  const alike = names.flatMap((s, i) => (ends[i] !== s && Math.max(1, length(ends[i]) - 1) <= start.get(s)! ? [i] : []))
  if (!alike.length) return ends

  const flip = (s: string) => Array.from(s).reverse().join('')
  const end = sharedStart(names.map(flip))
  const tails = alike.map((i) => clipStart(names[i], room(i), size))
  const parts = alike.map((i) => {
    const chars = Array.from(names[i])
    const to = start.get(names[i])! + 1
    return clipStart(to < chars.length ? `${chars.slice(0, to).join('')}…` : names[i], room(i), size)
  })
  const both = alike.map((i) => clipMiddle(names[i], room(i), size))
  // 選分得出最多個的寫法，一樣多就選前面的
  const told = (texts: string[], ok: (t: string, k: number) => boolean = () => true) => new Set(texts.filter((t, k) => t !== '…' && ok(t, k))).size
  const styles = [
    { texts: tails, told: told(tails, (t, k) => length(t) - 1 > end.get(flip(names[alike[k]]))!) },
    { texts: parts, told: told(parts) },
    { texts: both, told: told(both) },
  ]
  const best = styles.reduce((a, b) => (b.told > a.told ? b : a))
  if (best.told > 1 || (best.told && new Set(alike.map((i) => names[i])).size === 1)) alike.forEach((i, k) => (ends[i] = best.texts[k]))
  return ends
}

/** `clipNames` 的結果，給用名稱查的地方：回傳「名稱 → 要寫什麼」 */
export function nameClipper(names: readonly string[], px: number, options: ClipTextOptions = {}): (name: string) => string {
  const shown = new Map(clipNames(names, px, options).map((t, i) => [names[i], t]))
  return (name) => shown.get(name) ?? clipText(name, px, options)
}
