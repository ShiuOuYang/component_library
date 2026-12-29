/**
 * 排序與數字、時間的寫法：同樣的規則只準備一次
 *
 * `a.localeCompare(b, undefined, { numeric: true })`、`n.toLocaleString(locale, { … })`、
 * `new Intl.DateTimeFormat(locale, { … }).format(d)`，每呼叫一次瀏覽器就重新準備一份規則：
 * 五千筆的時間要兩百多毫秒，準備好重複用只要幾毫秒。表格的每一格、清單的每一列、排序時的每一次比較都用這裡的。
 *
 * 整個元件只用一種寫法時，`computed(() => new Intl.NumberFormat(…))` 也可以。
 * @internal
 */

// ---- 排序 ----

/** 第一次用到才準備 */
function comparing(options: Intl.CollatorOptions): (a: string, b: string) => number {
  let made: Intl.Collator | undefined
  return (a, b) => (made ??= new Intl.Collator(undefined, options)).compare(a, b)
}

/** 文字裡的數字照大小排：L2 在 L10 前面 */
export const compareNatural = comparing({ numeric: true })
/** 數字照大小排，也不分大小寫：儲位、設備名稱 */
export const compareLoose = comparing({ numeric: true, sensitivity: 'base' })
/** 只有不分大小寫，數字一個字一個字比（跟 Excel 排序文字一樣） */
export const compareIgnoreCase = comparing({ sensitivity: 'base' })

// ---- 數字、時間 ----

/** 同一種寫法只留一份；種類就是程式裡寫的那幾種，不會一直變多 */
function keeping<O extends object, F>(make: (locale: string | undefined, options: O) => F): (locale: string | undefined, options: O) => F {
  const made = new Map<string, F>()
  return (locale, options) => {
    const key = `${locale ?? ''}|${JSON.stringify(options)}`
    let one = made.get(key)
    if (!one) made.set(key, (one = make(locale, options)))
    return one
  }
}

const numberFormat = keeping((locale, options: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, options))
const dateFormat = keeping((locale, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options))

/** 跟 `value.toLocaleString(locale, options)` 寫出來的一樣 */
export const localeNumber = (value: number, locale: string | undefined, options: Intl.NumberFormatOptions = {}): string =>
  numberFormat(locale, options).format(value)

/** 跟 `date.toLocaleString(locale, options)` 寫出來的一樣；要哪幾項（年月日時分）都要寫在 `options` 裡 */
export function localeDate(value: Date | number, locale: string | undefined, options: Intl.DateTimeFormatOptions): string {
  // 看不懂的時間：Intl 會丟錯，整個元件就不見了
  return Number.isNaN(Number(value)) ? String(new Date(NaN)) : dateFormat(locale, options).format(value)
}

/** 年月日時分秒，24 小時制 */
export const FULL_TIME: Intl.DateTimeFormatOptions = {
  hour12: false,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
}
