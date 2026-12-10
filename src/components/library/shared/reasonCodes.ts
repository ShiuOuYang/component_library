/**
 * reasonCodes - 原因代碼（ChptReasonPicker 使用，也可單獨用在報表、匯入檢查）
 *
 * 停機原因、不良原因、報廢原因、延遲原因……現場要「快、準、一致」：
 * 大按鈕點一下就好，代碼統一（之後才能做柏拉圖），常用的排在最前面。
 */

export type ReasonTone = 'danger' | 'warning' | 'info' | 'success' | 'neutral'

export interface ReasonCode {
  /** 代碼（存進資料庫的值） */
  code: string
  /** 顯示名稱 */
  label: string
  /** 分類（停機、品質、物料…） */
  category?: string
  /** 額外的搜尋關鍵字（別名、英文、簡稱） */
  keywords?: string[]
  /** Material Symbols 圖示名稱 */
  icon?: string
  /** 色條顏色 */
  tone?: ReasonTone
  /** 停用（仍顯示，但不能選） */
  disabled?: boolean
}

/** 依出現順序列出分類（沒有分類的不列） */
export function reasonCategories(reasons: readonly ReasonCode[]): string[] {
  const seen: string[] = []
  for (const r of reasons) {
    if (r.category && !seen.includes(r.category)) seen.push(r.category)
  }
  return seen
}

const norm = (s: string): string => s.normalize('NFKC').toLowerCase()

/**
 * 篩選：category 為 null 時不限分類；query 以空白分成多個詞，每個詞都要出現在代碼、名稱、分類或關鍵字裡
 * （不分大小寫，全形英數視同半形）。
 */
export function filterReasons(reasons: readonly ReasonCode[], query = '', category: string | null = null): ReasonCode[] {
  const terms = norm(query).split(/\s+/).filter(Boolean)
  return reasons.filter((r) => {
    if (category !== null && r.category !== category) return false
    if (!terms.length) return true
    const hay = norm([r.code, r.label, r.category ?? '', ...(r.keywords ?? [])].join(' '))
    return terms.every((t) => hay.includes(t))
  })
}

/** 把剛用過的代碼放到最前面（去掉重複，最多 max 個） */
export function pushRecentReason(recent: readonly string[], code: string, max = 6): string[] {
  return [code, ...recent.filter((c) => c !== code)].slice(0, Math.max(0, max))
}

/** 依常用順序取出存在、未停用的原因 */
export function recentReasons(reasons: readonly ReasonCode[], recent: readonly string[]): ReasonCode[] {
  const byCode = new Map(reasons.map((r) => [r.code, r]))
  return recent.map((c) => byCode.get(c)).filter((r): r is ReasonCode => !!r && !r.disabled)
}
