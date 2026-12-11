/**
 * routeInterlock - 過站檢查（ChptRouteInterlock 使用，也可在後端做同樣的檢查）
 *
 * 每個序號依途程（工站順序）一站一站過。到了某一站先檢查：
 * - 前面每個必經站最後一次都是良品（沒做就是跳站）
 * - 最後一次過站不是不良（不良要先修理、在原站重測）
 * - 這一站還沒過（不能重複過站）
 */

export interface RouteStation {
  id: string
  /** 顯示名稱 */
  name?: string
  /** 選配站（不檢查有沒有做） */
  optional?: boolean
}

export type RouteResult = 'pass' | 'fail'

export interface RoutePass {
  id: string
  serial: string
  /** 工站 id */
  station: string
  result: RouteResult
  /** epoch ms */
  at: number
  by?: string
}

export type RouteBlockKind = 'station' | 'skipped' | 'failed' | 'repeat'

export interface RouteCheck {
  ok: boolean
  /** 擋下的原因 */
  kind?: RouteBlockKind
  /** 跳過的必經站（kind = 'skipped'） */
  missing?: string[]
  /** 最後一次過站（kind = 'failed' / 'repeat'） */
  last?: RoutePass
}

export type RouteStationStatus = 'pending' | 'pass' | 'fail'

const norm = (s: string): string => s.trim().toUpperCase()

/** 這個序號的過站紀錄，依時間排序 */
export function serialHistory(passes: readonly RoutePass[], serial: string): RoutePass[] {
  const key = norm(serial)
  return passes.filter((p) => norm(p.serial) === key).sort((a, b) => a.at - b.at)
}

/** 這個序號在某一站最後一次的紀錄 */
export function lastAtStation(passes: readonly RoutePass[], serial: string, station: string): RoutePass | null {
  const h = serialHistory(passes, serial).filter((p) => p.station === station)
  return h.length ? h[h.length - 1]! : null
}

/** 每一站的狀態（最後一次的結果） */
export function routeProgress(route: readonly RouteStation[], passes: readonly RoutePass[], serial: string): { station: RouteStation; status: RouteStationStatus; last: RoutePass | null }[] {
  return route.map((station) => {
    const last = lastAtStation(passes, serial, station.id)
    return { station, status: last ? last.result : 'pending', last }
  })
}

/** 下一個該過的必經站；全部完成為 null */
export function nextStation(route: readonly RouteStation[], passes: readonly RoutePass[], serial: string): RouteStation | null {
  return routeProgress(route, passes, serial).find((p) => !p.station.optional && p.status !== 'pass')?.station ?? null
}

/** 檢查序號能不能在這一站過站；allowRepeat 時已過的站可以再過 */
export function checkRoute(
  route: readonly RouteStation[],
  passes: readonly RoutePass[],
  serial: string,
  station: string,
  allowRepeat = false,
): RouteCheck {
  const idx = route.findIndex((s) => s.id === station)
  if (idx < 0) return { ok: false, kind: 'station' }
  const history = serialHistory(passes, serial)
  const last = history[history.length - 1]
  if (last && last.result === 'fail' && last.station !== station) return { ok: false, kind: 'failed', last }
  const missing = route
    .slice(0, idx)
    .filter((s) => !s.optional && lastAtStation(passes, serial, s.id)?.result !== 'pass')
    .map((s) => s.id)
  if (missing.length) return { ok: false, kind: 'skipped', missing }
  const here = lastAtStation(passes, serial, station)
  if (here?.result === 'pass' && !allowRepeat) return { ok: false, kind: 'repeat', last: here }
  return { ok: true }
}

export interface RouteStationSummary {
  /** 過站的序號數 */
  serials: number
  pass: number
  fail: number
  /** 一次就良品的序號比例（0 ~ 1）；沒有資料為 null */
  firstPassYield: number | null
}

/** 某一站的統計（只算 since 之後） */
export function summarizeStation(passes: readonly RoutePass[], station: string, since = -Infinity): RouteStationSummary {
  const here = passes.filter((p) => p.station === station && p.at >= since).sort((a, b) => a.at - b.at)
  const first = new Map<string, RouteResult>()
  let pass = 0
  let fail = 0
  for (const p of here) {
    if (p.result === 'pass') pass += 1
    else fail += 1
    const k = norm(p.serial)
    if (!first.has(k)) first.set(k, p.result)
  }
  const firstPass = [...first.values()].filter((r) => r === 'pass').length
  return { serials: first.size, pass, fail, firstPassYield: first.size ? firstPass / first.size : null }
}
