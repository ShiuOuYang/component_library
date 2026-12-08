/**
 * 節拍（takt time）計算
 *
 * 節拍時間 = 可用生產時間 ÷ 需求數量：每隔這麼久就要完成一件，才趕得上出貨。
 *
 * taktTime(450 * 60, 300)      // 可用 450 分鐘、要做 300 件 → 90 秒一件
 * taktStatus(75_000, 90_000)   // 'warn'（已用掉 80% 以上）
 * taktPace(10, 960_000, 90_000) // { expected: 10, delta: 0 }：準時
 */

export type TaktStatus = 'ok' | 'warn' | 'over'

/** 節拍時間（秒）；可用時間或需求不合理時回傳 0 */
export function taktTime(availableSeconds: number, demand: number): number {
  if (!(availableSeconds > 0) || !(demand > 0)) return 0
  return availableSeconds / demand
}

/** 這一件做到目前的狀態：未達 warnAt 為 ok、超過節拍為 over */
export function taktStatus(elapsedMs: number, taktMs: number, warnAt = 0.8): TaktStatus {
  if (!(taktMs > 0)) return 'ok'
  if (elapsedMs > taktMs) return 'over'
  return elapsedMs >= taktMs * warnAt ? 'warn' : 'ok'
}

/** 依已經生產的時間算出「應該完成幾件」，與實際完成數相比 */
export function taktPace(done: number, activeMs: number, taktMs: number): { expected: number; delta: number } {
  const expected = taktMs > 0 ? Math.floor(Math.max(0, activeMs) / taktMs) : 0
  return { expected, delta: done - expected }
}

/** 毫秒 → 'm:ss'；signed 時超過的部分加 '+'。倒數用無條件進位（還剩 0.2 秒顯示 0:01） */
export function formatTaktTime(ms: number, options: { signed?: boolean; ceil?: boolean } = {}): string {
  const negative = ms < 0
  const abs = Math.abs(ms) / 1000
  const total = options.ceil && !negative ? Math.ceil(abs) : Math.floor(abs)
  const m = Math.floor(total / 60)
  const s = total % 60
  const text = `${m}:${String(s).padStart(2, '0')}`
  return negative && options.signed ? `+${text}` : text
}
