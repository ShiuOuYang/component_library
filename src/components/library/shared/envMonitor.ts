/**
 * 溫溼度監控（ChptEnvMonitor）：無塵室、倉庫、冰箱、乾燥箱等多個感測點的即時讀值。
 *
 * 每個感測點有上下限（超出為警報）與預警範圍（接近上下限為預警）；
 * 太久沒有更新視為「斷線」，和超限一樣要有人去看，不能讓畫面停在最後一個正常的數字。
 * 所有函式都是純函式，不改動傳入的資料。
 */

export interface EnvSensor {
  id: string
  /** 名稱（例如「SMT 線 溫度」） */
  label: string
  /** 單位（例如 °C、%RH、Pa） */
  unit?: string
  /** 目前讀值；null 為還沒有資料 */
  value: number | null
  /** 讀值時間（epoch 毫秒）；沒給時不判斷斷線 */
  updatedAt?: number | null
  /** 下限：低於此值為警報 */
  min?: number
  /** 上限：高於此值為警報 */
  max?: number
  /** 預警下限：低於此值（但未低於 min）為預警 */
  warnMin?: number
  /** 預警上限：高於此值（但未高於 max）為預警 */
  warnMax?: number
  /** 最近的讀值（舊到新），畫走勢用 */
  history?: number[]
  /** 小數位數（預設 1） */
  decimals?: number
  /** 群組（例如區域、房間） */
  group?: string
}

/** ok 正常、warn 預警、alarm 超限、stale 斷線（太久沒更新）、nodata 沒有資料 */
export type EnvLevel = 'ok' | 'warn' | 'alarm' | 'stale' | 'nodata'

/** 判斷只看讀值與上下限，不看時間 */
export function valueLevel(sensor: Pick<EnvSensor, 'min' | 'max' | 'warnMin' | 'warnMax'>, value: number | null | undefined): Exclude<EnvLevel, 'stale'> {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'nodata'
  if (sensor.min !== undefined && value < sensor.min) return 'alarm'
  if (sensor.max !== undefined && value > sensor.max) return 'alarm'
  if (sensor.warnMin !== undefined && value < sensor.warnMin) return 'warn'
  if (sensor.warnMax !== undefined && value > sensor.warnMax) return 'warn'
  return 'ok'
}

/** 感測點目前的狀態；staleAfter 毫秒沒更新就是斷線（0 不判斷） */
export function envLevel(sensor: EnvSensor, now: number, staleAfter = 0): EnvLevel {
  const level = valueLevel(sensor, sensor.value)
  if (level === 'nodata') return level
  if (staleAfter > 0 && sensor.updatedAt !== null && sensor.updatedAt !== undefined && now - sensor.updatedAt > staleAfter) return 'stale'
  return level
}

/** 需要有人處理的狀態 */
export function isEnvAlarm(level: EnvLevel): boolean {
  return level === 'alarm' || level === 'stale'
}

/** 超出上下限多少：正數為高於上限、負數為低於下限、範圍內為 0 */
export function envDeviation(sensor: EnvSensor, value = sensor.value): number {
  if (value === null || value === undefined || !Number.isFinite(value)) return 0
  if (sensor.max !== undefined && value > sensor.max) return value - sensor.max
  if (sensor.min !== undefined && value < sensor.min) return value - sensor.min
  return 0
}

/** 依小數位數格式化；null 顯示 '--' */
export function formatEnvValue(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '--'
  return value.toFixed(Math.max(0, decimals))
}

export type EnvSummary = Record<EnvLevel, number>

export function summarizeEnv(sensors: EnvSensor[], now: number, staleAfter = 0): EnvSummary {
  const out: EnvSummary = { ok: 0, warn: 0, alarm: 0, stale: 0, nodata: 0 }
  for (const s of sensors) out[envLevel(s, now, staleAfter)]++
  return out
}

/** 嚴重程度排序用：超限 > 斷線 > 預警 > 沒資料 > 正常 */
export const ENV_LEVEL_RANK: Record<EnvLevel, number> = { alarm: 0, stale: 1, warn: 2, nodata: 3, ok: 4 }

export interface EnvTrendGeometry {
  /** 走勢線的 points（polyline 用）；少於 2 點為空字串 */
  points: string
  /** 上下限之間（正常範圍）的帶狀區；沒有上下限為 null */
  band: { y: number; height: number } | null
  /** 每一點的座標與是否超限 */
  dots: { x: number; y: number; level: Exclude<EnvLevel, 'stale'> }[]
}

/**
 * 走勢圖的座標。縱軸範圍同時包含讀值與上下限，所以上下限線一定看得到，
 * 一眼就知道離界線還有多遠。
 */
export function envTrend(sensor: EnvSensor, width: number, height: number, pad = 2): EnvTrendGeometry {
  const values = (sensor.history ?? []).filter((v) => Number.isFinite(v))
  const limits = [sensor.min, sensor.max].filter((v): v is number => v !== undefined && Number.isFinite(v))
  const all = [...values, ...limits]
  if (!all.length) return { points: '', band: null, dots: [] }
  let lo = Math.min(...all)
  let hi = Math.max(...all)
  if (hi === lo) {
    lo -= 1
    hi += 1
  }
  const span = hi - lo
  lo -= span * 0.1
  hi += span * 0.1
  const y = (v: number) => pad + (1 - (v - lo) / (hi - lo)) * (height - pad * 2)
  const step = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0
  const dots = values.map((v, i) => ({ x: pad + i * step, y: y(v), level: valueLevel(sensor, v) }))
  const points = dots.length > 1 ? dots.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(' ') : ''
  let band: EnvTrendGeometry['band'] = null
  if (limits.length) {
    const top = sensor.max !== undefined ? y(sensor.max) : pad
    const bottom = sensor.min !== undefined ? y(sensor.min) : height - pad
    band = { y: top, height: Math.max(0, bottom - top) }
  }
  return { points, band, dots }
}

/** 加一筆讀值：更新 value、updatedAt，並把它接到 history 後面（最多保留 keep 筆） */
export function pushEnvReading(sensor: EnvSensor, value: number, at: number, keep = 60): EnvSensor {
  const history = [...(sensor.history ?? []), value]
  return { ...sensor, value, updatedAt: at, history: history.slice(Math.max(0, history.length - keep)) }
}
