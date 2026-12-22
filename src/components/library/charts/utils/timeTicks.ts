import * as d3 from 'd3'
import type { ChptLocale } from '../../shared/locale'

/**
 * 時間軸刻度的預設文字：24 小時制的時分；整天標月/日，月初標月份，年初標年份
 *
 * d3 的預設是英文 12 小時制（08 AM、Wed 02、September），不會跟著語系換。
 * @param utc 比例尺用 scaleUtc 時為 true
 */
export function timeTickFormat(locale: ChptLocale, utc = false): (date: Date) => string {
  const { month, year } = locale.chart.timeFormat
  const f = utc ? d3.utcFormat : d3.timeFormat
  const startOf = utc
    ? { second: d3.utcSecond, minute: d3.utcMinute, day: d3.utcDay, month: d3.utcMonth, year: d3.utcYear }
    : { second: d3.timeSecond, minute: d3.timeMinute, day: d3.timeDay, month: d3.timeMonth, year: d3.timeYear }
  const text = { ms: f('.%L'), second: f('%H:%M:%S'), minute: f('%H:%M'), day: f('%m/%d'), month: f(month), year: f(year) }
  return (d) => {
    if (startOf.second(d) < d) return text.ms(d)
    if (startOf.minute(d) < d) return text.second(d)
    if (startOf.day(d) < d) return text.minute(d)
    if (startOf.month(d) < d) return text.day(d)
    return (startOf.year(d) < d ? text.month : text.year)(d)
  }
}
