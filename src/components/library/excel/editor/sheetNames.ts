import { safeSheetName, SHEET_NAME_MOST, sheetNameFrom } from '../../shared/exportData'

/**
 * 工作表的名稱：Excel 收得下、沒有別張在用的。都是純函式。
 *
 * 🔧 原本打什麼就是什麼：改成 2026/01、超過 31 個字，之後匯出就失敗，整個檔案拿不到
 */

/** 從第一種（nth 是 1）開始試，第一個沒有人用的。公式找工作表不分大小寫，這裡也不分：Data 和 data 會互相搶 */
function firstFree(taken: readonly string[], nameOf: (nth: number) => string): string {
  const names = new Set(taken.map((name) => name.toLowerCase()))
  let nth = 1
  while (names.has(nameOf(nth).toLowerCase())) nth++
  return nameOf(nth)
}

/** 後面加上去的一定在：太長的話，剪短的是前面 */
const withTail = (name: string, tail: string): string => name.slice(0, SHEET_NAME_MOST - tail.length) + tail

/**
 * 新增一張。結尾是數字的接著往下編：Sheet1 → Sheet2。
 * ⚠️ 原本直接在後面接數字：預設名稱是 Sheet1，第二張就變成「Sheet12」、第三張「Sheet13」。
 */
export function nextName(base: string, taken: readonly string[]): string {
  const name = safeSheetName(base)
  const [, stem, digits] = /^([^]*?)(\d*)$/.exec(name)!
  return firstFree(taken, (nth) => (nth === 1 ? name : withTail(stem, String(Number(digits || 1) + nth - 1))))
}

/** 改名。有別張在用的，後面加 _2；什麼都沒打、沒有一個字能用的是空字串 */
export function givenName(text: string, taken: readonly string[]): string {
  const name = sheetNameFrom(text)
  return firstFree(taken, (nth) => (nth === 1 ? name : withTail(name, `_${nth}`)))
}

/** 複製一張：Data → Data (2)，再複製哪一張都是 Data (3) */
export function copyName(name: string, taken: readonly string[]): string {
  const stem = name.replace(/ \(\d+\)$/, '')
  return firstFree(taken, (nth) => withTail(stem, ` (${nth + 1})`))
}
