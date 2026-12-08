/**
 * 七段顯示器的字形與排版
 *
 * 段位依慣例命名：
 *
 *    aaa
 *   f   b
 *    ggg
 *   e   c
 *    ddd  .
 *
 * 每個字元是一個 7 位元遮罩（bit 0 = a … bit 6 = g）。
 * 七段顯示器畫不出所有字母：K、M、V、W、X、Z 沒有可辨認的寫法，遇到時顯示空白。
 */

export type SegmentName = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g'
export const SEGMENT_NAMES: readonly SegmentName[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g']

const mask = (segs: string): number => [...segs].reduce((m, s) => m | (1 << SEGMENT_NAMES.indexOf(s as SegmentName)), 0)

/** 字元 → 段位遮罩；大小寫只有一種寫法的字母兩種都對應到同一個 */
export const SEGMENT_FONT: Readonly<Record<string, number>> = Object.freeze({
  '0': mask('abcdef'),
  '1': mask('bc'),
  '2': mask('abdeg'),
  '3': mask('abcdg'),
  '4': mask('bcfg'),
  '5': mask('acdfg'),
  '6': mask('acdefg'),
  '7': mask('abc'),
  '8': mask('abcdefg'),
  '9': mask('abcdfg'),
  A: mask('abcefg'),
  b: mask('cdefg'),
  C: mask('adef'),
  c: mask('deg'),
  d: mask('bcdeg'),
  E: mask('adefg'),
  F: mask('aefg'),
  G: mask('acdef'),
  H: mask('bcefg'),
  h: mask('cefg'),
  I: mask('ef'),
  i: mask('e'),
  J: mask('bcde'),
  L: mask('def'),
  n: mask('ceg'),
  O: mask('abcdef'),
  o: mask('cdeg'),
  P: mask('abefg'),
  q: mask('abcfg'),
  r: mask('eg'),
  S: mask('acdfg'),
  t: mask('defg'),
  U: mask('bcdef'),
  u: mask('cde'),
  y: mask('bcdfg'),
  '-': mask('g'),
  _: mask('d'),
  '=': mask('dg'),
  '°': mask('abfg'),
  "'": mask('f'),
  ' ': 0,
})

/** 查字元的段位；找不到時試另一種大小寫，還是沒有就是空白（0） */
export function segmentsFor(char: string): number {
  if (char in SEGMENT_FONT) return SEGMENT_FONT[char]
  const other = char === char.toUpperCase() ? char.toLowerCase() : char.toUpperCase()
  return SEGMENT_FONT[other] ?? 0
}

export type SegmentCell =
  | { kind: 'digit'; char: string; segments: number; dot: boolean }
  | { kind: 'colon'; char: ':' }

/**
 * 文字 → 顯示格：'.' 併到前一格的小數點（開頭的 '.' 自成一格），':' 是冒號格。
 * parseSegmentText('12:34') → 4 個數字格 + 1 個冒號格
 */
export function parseSegmentText(text: string): SegmentCell[] {
  const cells: SegmentCell[] = []
  for (const char of [...String(text ?? '')]) {
    if (char === '.' || char === ',') {
      const prev = cells[cells.length - 1]
      if (prev && prev.kind === 'digit' && !prev.dot) prev.dot = true
      else cells.push({ kind: 'digit', char: ' ', segments: 0, dot: true })
    } else if (char === ':') {
      cells.push({ kind: 'colon', char: ':' })
    } else {
      cells.push({ kind: 'digit', char, segments: segmentsFor(char), dot: false })
    }
  }
  return cells
}

/** 數字格的數量（不含小數點與冒號） */
export function segmentDigitCount(text: string): number {
  return parseSegmentText(text).filter((c) => c.kind === 'digit').length
}

export interface FormatSegmentOptions {
  /** 位數（數字格數）；不足時左邊補齊，太長時顯示全部 '-' */
  digits?: number
  /** 數字的小數位數 */
  decimals?: number
  /** 左邊補空白或 0（預設空白；負號留在最左邊） */
  pad?: 'blank' | 'zero'
}

/**
 * 數值 → 要顯示的文字（對齊到固定位數，像儀表一樣靠右）。
 * formatSegmentValue(3.14159, { digits: 4, decimals: 2 }) → ' 3.14'
 * formatSegmentValue(-7, { digits: 4, pad: 'zero' })      → '-007'
 * formatSegmentValue(123456, { digits: 4 })               → '----'（超出位數）
 */
export function formatSegmentValue(value: number | string | null | undefined, options: FormatSegmentOptions = {}): string {
  const digits = options.digits && options.digits > 0 ? Math.floor(options.digits) : 0
  let text: string
  if (value === null || value === undefined || (typeof value === 'number' && !Number.isFinite(value))) {
    text = digits ? '-'.repeat(digits) : '-'
    return text
  }
  if (typeof value === 'number') {
    text = options.decimals !== undefined && options.decimals >= 0 ? value.toFixed(Math.min(20, Math.floor(options.decimals))) : String(value)
  } else {
    text = value
  }
  if (!digits) return text
  const count = segmentDigitCount(text)
  if (count > digits) return '-'.repeat(digits)
  if (count === digits) return text
  const fill = digits - count
  if (options.pad === 'zero' && typeof value === 'number') {
    const negative = text.startsWith('-')
    const body = negative ? text.slice(1) : text
    return (negative ? '-' : '') + '0'.repeat(fill) + body
  }
  return ' '.repeat(fill) + text
}
