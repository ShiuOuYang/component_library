import { CHART_SAMPLES, type ChartSample } from './samples'

/** 加在每個名稱 [前面, 後面] 的字：現場常見的長名稱 */
export const LONG_NAMES = {
  中文: ['', ' 二期東側高速貼片生產線設備'],
  英文: ['', ' North building high-speed placement line'],
  /** 中間沒有空白，不會自己換行 */
  代碼: ['', '-SMT_LINE_02_REFLOW_OVEN_ZONE5'],
  /** 前面都一樣：截短時只留前面的話，每一個都長得一樣 */
  同一個開頭: ['SMT_LINE_02_', ''],
} as const
type Extra = (typeof LONG_NAMES)[keyof typeof LONG_NAMES]

/** 不是名稱的欄位：代號、對照用的鍵、狀態、顏色、單位 */
const NOT_NAMES = new Set(['id', 'source', 'target', 'station', 'stops', 'key', 'op', 'type', 'status', 'state', 'color', 'date', 'unit', 'path', 'day_', 'fmt', 'yAxis', 'equipmentId'])
/** 不是名稱的值：顏色、日期、狀態、記號、畫法 */
const NOT_NAME = /^(#|rgb|var\(|\d{4}-\d|run$|down$|idle$|×$|\+$|left$|right$|line$|bar$|scatter$|stacked-bar$)/
/** 欄位對應、選項：值是欄位名稱或固定的選項 */
const OPTION = /Fields?$|^(x|y|mode|response|value|label)$/

function lengthen(v: unknown, key: string, nested: boolean, [head, tail]: Extra): unknown {
  if (typeof v === 'string') return nested && v && !NOT_NAMES.has(key) && !NOT_NAME.test(v) ? head + v + tail : v
  if (Array.isArray(v)) return v.map((x) => lengthen(x, key, true, [head, tail] as Extra))
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype)
    // 中文的欄位名稱會直接當成系列、檢驗項目的名稱
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [/[\u4e00-\u9fff]/.test(k) ? head + k + tail : k, lengthen(x, k, nested, [head, tail] as Extra)]))
  return v
}

/** 每張圖一份，資料裡的名稱都變長 */
export const longNameSamples = (extra: Extra): ChartSample[] =>
  CHART_SAMPLES.map((s) => ({ ...s, props: Object.fromEntries(Object.entries(s.props).map(([k, v]) => [k, OPTION.test(k) ? v : lengthen(v, k, false, extra)])) }))
