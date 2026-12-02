/**
 * 時間值的共用轉換。
 */

/** 時間值 → epoch ms；無法解析時為 null */
export function toTime(v: number | string | Date | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null
  const t = v instanceof Date ? v.getTime() : typeof v === 'number' ? v : Date.parse(v)
  return Number.isFinite(t) ? t : null
}
