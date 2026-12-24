import { computed, type ComputedRef } from 'vue'
import { useLocale } from '../../shared/config'

/** 隱藏表格最多列幾列 */
export const TABLE_ROWS = 500

/**
 * 給螢幕閱讀器的隱藏表格要列哪幾列
 *
 * ✅ 一筆一列、一列好幾格：五千筆就是三萬多個看不到的元素，佔掉大半的時間，也沒有人聽得完。
 * 只列前面的，總共幾筆寫在標題（note 接在 <caption> 後面）；要全部的資料用外框的資料表或下載
 */
export function useTableRows<T>(rows: () => readonly T[]): { list: ComputedRef<readonly T[]>; note: ComputedRef<string> } {
  const i18n = useLocale()
  return {
    list: computed(() => (rows().length > TABLE_ROWS ? rows().slice(0, TABLE_ROWS) : rows())),
    note: computed(() => {
      const { chart, chartFrame, code } = i18n.value
      const total = rows().length
      return total > TABLE_ROWS ? `${chart.clauseSeparator}${chartFrame.rowCap(TABLE_ROWS.toLocaleString(code), total.toLocaleString(code))}` : ''
    }),
  }
}
