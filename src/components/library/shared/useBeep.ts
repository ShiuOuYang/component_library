import { effectScope, getCurrentScope, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { readStoredJSON, writeStoredJSON } from './safeStorage'

/**
 * useBeep — 提示音（Web Audio，不需要音檔）
 *
 * 掃描成功「嗶」、錯誤「嘟嘟」、警告、作業完成：現場的人眼睛在工件上，聽聲音就知道結果。
 *
 * - 內建 ok / ng / warn / done / tap 五種，也可以自己給音（頻率、長度、間隔、波形）
 * - 全站共用一個 AudioContext；第一次點擊或按鍵時自動解鎖（瀏覽器規定要有使用者操作才能出聲）
 * - 還沒有使用者操作前的提示音直接略過，不會累積到解鎖時一次響出來
 * - 靜音與音量是全站共用的設定，存在 localStorage（換頁、重新整理都還在）；ChptSoundToggle 就是改這個
 * - muted 選項是這個呼叫者自己的靜音（例如元件的 sound=false），和全站靜音是「或」的關係
 */

export type BeepPreset = 'ok' | 'ng' | 'warn' | 'done' | 'tap'

export interface BeepTone {
  /** 頻率（Hz） */
  frequency: number
  /** 長度（ms） */
  duration: number
  /** 相對於第一個音的延遲（ms），預設 0 */
  delay?: number
  /** 波形，預設 sine */
  type?: OscillatorType
  /** 這個音的音量倍率 0–1，預設 1 */
  gain?: number
}

/** 內建提示音 */
export const BEEP_PRESETS: Readonly<Record<BeepPreset, readonly BeepTone[]>> = {
  /** 成功：短而高 */
  ok: [{ frequency: 1320, duration: 90 }],
  /** 失敗：兩聲低音 */
  ng: [
    { frequency: 220, duration: 180 },
    { frequency: 220, duration: 180, delay: 220 },
  ],
  /** 警告（重複、需注意）：中音 */
  warn: [{ frequency: 660, duration: 90 }],
  /** 完成：上行三音 */
  done: [
    { frequency: 880, duration: 90 },
    { frequency: 1175, duration: 90, delay: 110 },
    { frequency: 1568, duration: 160, delay: 220 },
  ],
  /** 按鍵回饋：很短 */
  tap: [{ frequency: 1000, duration: 30, gain: 0.5 }],
}

export interface UseBeepOptions {
  /** 這個呼叫者自己的靜音（和全站靜音是「或」） */
  muted?: MaybeRefOrGetter<boolean | undefined>
  /** 這個呼叫者的音量倍率 0–1，預設 1（再乘上全站音量） */
  volume?: MaybeRefOrGetter<number | undefined>
}

export interface UseBeepReturn {
  /** 瀏覽器支援 Web Audio */
  isSupported: boolean
  /** 全站靜音（可寫，會記住） */
  muted: Ref<boolean>
  /** 全站音量 0–1（可寫，會記住） */
  volume: Ref<number>
  /** 已解鎖（有過使用者操作、可以出聲） */
  unlocked: Readonly<Ref<boolean>>
  /** 播放；回傳是否真的出聲（靜音、不支援、尚未解鎖時 false） */
  play: (sound: BeepPreset | readonly BeepTone[]) => boolean
  /** 在使用者操作的事件處理裡呼叫，立刻解鎖 */
  unlock: () => Promise<boolean>
  /** 切換全站靜音，回傳切換後是否靜音 */
  toggleMute: () => boolean
}

/** 全站設定存在這個 key */
export const BEEP_STORAGE_KEY = 'chpt-sound'
/** 最大輸出增益（音量 1 時）；方波、鋸齒波聽起來比較大聲，會再打折 */
const MAX_GAIN = 0.15

interface StoredSettings {
  muted: boolean
  volume: number
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1)

// ---- 全站共用狀態 ----
let settingsLoaded = false
const globalMuted = ref(false)
const globalVolume = ref(1)
const globalUnlocked = ref(false)
let ctx: AudioContext | null = null
let users = 0
let gestureBound = false

function loadSettings(): void {
  if (settingsLoaded) return
  settingsLoaded = true
  const stored = readStoredJSON<Partial<StoredSettings>>(BEEP_STORAGE_KEY, {}, (v) => typeof v === 'object' && v !== null)
  globalMuted.value = stored.muted === true
  globalVolume.value = typeof stored.volume === 'number' ? clamp01(stored.volume) : 1
  // 獨立的 scope：第一個呼叫者（元件）卸載時不能把存檔的 watch 一起停掉
  effectScope(true).run(() => {
    watch([globalMuted, globalVolume], ([muted, volume]) => {
      writeStoredJSON(BEEP_STORAGE_KEY, { muted, volume: clamp01(volume) })
    })
  })
}

function audioConstructor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
}

function getContext(): AudioContext | null {
  if (ctx) return ctx
  const Ctx = audioConstructor()
  if (!Ctx) return null
  try {
    ctx = new Ctx()
  } catch {
    return null
  }
  refreshUnlocked()
  return ctx
}

/** 沒有 state 的實作（舊瀏覽器、測試替身）當作可以出聲 */
function refreshUnlocked(): void {
  globalUnlocked.value = !!ctx && (ctx.state === undefined || ctx.state === 'running')
}

function hasUserActivation(): boolean {
  const activation = typeof navigator !== 'undefined' ? (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation : undefined
  return activation ? activation.hasBeenActive : true
}

async function unlock(): Promise<boolean> {
  const c = getContext()
  if (!c) return false
  if (c.state === 'suspended' && typeof c.resume === 'function') {
    try {
      await c.resume()
    } catch {
      /* 還沒有使用者操作 */
    }
  }
  refreshUnlocked()
  if (globalUnlocked.value) unbindGesture()
  return globalUnlocked.value
}

const GESTURES = ['pointerdown', 'keydown', 'touchend'] as const
function onGesture(): void {
  void unlock()
}
function bindGesture(): void {
  if (gestureBound || typeof window === 'undefined') return
  gestureBound = true
  for (const type of GESTURES) window.addEventListener(type, onGesture, { capture: true, passive: true })
}
function unbindGesture(): void {
  if (!gestureBound) return
  gestureBound = false
  for (const type of GESTURES) window.removeEventListener(type, onGesture, { capture: true })
}

function release(): void {
  users = Math.max(0, users - 1)
  if (users > 0) return
  unbindGesture()
  const c = ctx
  ctx = null
  globalUnlocked.value = false
  if (c && typeof c.close === 'function') c.close().catch(() => {})
}

function schedule(c: AudioContext, tones: readonly BeepTone[], level: number): void {
  const t0 = c.currentTime
  for (const tone of tones) {
    const start = t0 + (tone.delay ?? 0) / 1000
    const end = start + Math.max(10, tone.duration) / 1000
    const type = tone.type ?? 'sine'
    const peak = Math.max(0.0002, level * clamp01(tone.gain ?? 1) * (type === 'square' || type === 'sawtooth' ? 0.5 : 1))
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = type
    osc.frequency.value = tone.frequency
    gain.gain.setValueAtTime(peak, start)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    osc.connect(gain).connect(c.destination)
    osc.start(start)
    osc.stop(end)
  }
}

export function useBeep(options: UseBeepOptions = {}): UseBeepReturn {
  loadSettings()
  const isSupported = !!audioConstructor()

  if (isSupported) {
    users++
    if (!globalUnlocked.value) bindGesture()
    if (getCurrentScope()) onScopeDispose(release)
  }

  function play(sound: BeepPreset | readonly BeepTone[]): boolean {
    if (!isSupported || globalMuted.value || toValue(options.muted)) return false
    const tones = typeof sound === 'string' ? BEEP_PRESETS[sound] : sound
    if (!tones?.length) return false
    const level = MAX_GAIN * clamp01(globalVolume.value) * clamp01(toValue(options.volume) ?? 1)
    if (level <= 0) return false
    const c = getContext()
    if (!c) return false
    try {
      if (c.state === 'suspended') {
        // 沒有使用者操作過：略過（不要累積到解鎖時一次響出來）
        if (!hasUserActivation() || typeof c.resume !== 'function') return false
        void c.resume().then(refreshUnlocked, () => {})
      }
      schedule(c, tones, level)
      return true
    } catch {
      /* 提示音失敗不影響作業 */
      return false
    }
  }

  function toggleMute(): boolean {
    globalMuted.value = !globalMuted.value
    return globalMuted.value
  }

  return { isSupported, muted: globalMuted, volume: globalVolume, unlocked: globalUnlocked, play, unlock, toggleMute }
}
