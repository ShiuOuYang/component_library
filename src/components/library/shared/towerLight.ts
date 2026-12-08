/**
 * towerLight — 三色燈號（ChptTowerLight）的型別與常用狀態對照
 */

export type TowerLightColor = 'red' | 'yellow' | 'green' | 'blue' | 'white'
/** off 熄滅、on 亮、blink 閃爍（1 Hz）、fast 快閃（2.5 Hz） */
export type TowerLightMode = 'off' | 'on' | 'blink' | 'fast'
/** 各燈的狀態；true 等同 'on'，沒寫的是熄滅 */
export type TowerLightState = Partial<Record<TowerLightColor, TowerLightMode | boolean>>

export type TowerLightPreset = 'run' | 'idle' | 'setup' | 'alarm' | 'stop' | 'maintenance' | 'off'

/** 閃爍週期（ms）：全頁共用，讓所有燈號同步閃 */
export const TOWER_LIGHT_PERIOD: Record<'blink' | 'fast', number> = { blink: 1000, fast: 400 }

const PRESETS: Record<TowerLightPreset, TowerLightState> = {
  run: { green: 'on' },
  idle: { yellow: 'on' },
  setup: { yellow: 'blink' },
  alarm: { red: 'blink' },
  stop: { red: 'on' },
  maintenance: { blue: 'on' },
  off: {},
}

/**
 * 常見設備狀態 → 燈號（依 IEC 60204-1 的慣例：紅＝異常／停止、黃＝注意、綠＝正常、藍＝需要操作）。
 * 各廠定義不同時請自己組 TowerLightState。
 */
export function towerLightPreset(status: TowerLightPreset): TowerLightState {
  return { ...PRESETS[status] }
}

/** 正規化：true → 'on'、false / undefined → 'off' */
export function towerLightMode(state: TowerLightState | undefined, color: TowerLightColor): TowerLightMode {
  const v = state?.[color]
  if (v === true) return 'on'
  if (!v) return 'off'
  return v
}
