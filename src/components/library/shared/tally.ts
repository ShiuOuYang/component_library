/**
 * 計數器（ChptTallyCounter）的計算：合計、良品數、良率。
 *
 * tallySummary({ ok: 96, scratch: 3, dent: 1 }, categories)
 * // → { total: 100, good: 96, defects: 4, yield: 0.96 }
 */

export type TallyTone = 'good' | 'bad' | 'warn' | 'neutral'

export interface TallyCategory {
  key: string
  label: string
  /** good 計入良品（良率的分子）、bad 不良、warn 注意、neutral 一般；預設 neutral */
  tone?: TallyTone
  /** 快捷鍵（useHotkey 格式，例如 '1'、'g'）；不給時前九個依序為 1–9 */
  hotkey?: string
  /** 停用這一類 */
  disabled?: boolean
}

export type TallyCounts = Record<string, number>

export interface TallySummary {
  total: number
  /** tone 為 good 的合計 */
  good: number
  /** tone 為 bad 的合計 */
  defects: number
  /** good / total；沒有任何 good 分類或合計為 0 時 null */
  yield: number | null
}

const count = (counts: TallyCounts, key: string): number => {
  const v = counts[key]
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

export function tallySummary(counts: TallyCounts, categories: readonly TallyCategory[]): TallySummary {
  let total = 0
  let good = 0
  let defects = 0
  let hasGood = false
  for (const c of categories) {
    const n = count(counts, c.key)
    total += n
    if (c.tone === 'good') {
      hasGood = true
      good += n
    } else if (c.tone === 'bad') {
      defects += n
    }
  }
  return { total, good, defects, yield: hasGood && total > 0 ? good / total : null }
}

/** 各分類的快捷鍵（沒給的前九個依序 1–9，其餘沒有） */
export function tallyHotkeys(categories: readonly TallyCategory[]): string[] {
  return categories.map((c, i) => c.hotkey ?? (i < 9 ? String(i + 1) : ''))
}
