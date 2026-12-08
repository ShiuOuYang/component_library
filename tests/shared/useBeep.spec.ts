import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { BEEP_PRESETS, BEEP_STORAGE_KEY, useBeep } from '@/components/library/shared/useBeep'
import ChptSoundToggle from '@/components/library/ui/ChptSoundToggle.vue'

interface Played {
  frequency: number
  type: string
  start: number
  stop: number
  peak: number
}

let played: Played[]
let instances: FakeCtx[]
let initialState: AudioContextState | undefined

class FakeCtx {
  currentTime = 10
  destination = {}
  state: AudioContextState | undefined = initialState
  closed = false
  constructor() {
    instances.push(this)
  }
  createOscillator() {
    let node: Played | null = null
    const o = {
      type: 'sine',
      frequency: { value: 0 },
      connect(g: { node: Played }) {
        node = g.node
        return { connect: () => undefined }
      },
      start(t: number) {
        node!.start = t
      },
      stop(t: number) {
        played.push({ ...node!, frequency: o.frequency.value, type: o.type, stop: t })
      },
    }
    return o
  }
  createGain() {
    const node: Played = { frequency: 0, type: '', start: 0, stop: 0, peak: 0 }
    return {
      node,
      gain: { setValueAtTime: (v: number) => (node.peak = v), exponentialRampToValueAtTime: () => undefined },
    }
  }
  resume() {
    this.state = 'running'
    return Promise.resolve()
  }
  close() {
    this.closed = true
    return Promise.resolve()
  }
}

const scopes: ReturnType<typeof effectScope>[] = []
function setup(options?: Parameters<typeof useBeep>[0]) {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(() => useBeep(options))!
}

beforeEach(() => {
  played = []
  instances = []
  initialState = undefined
  vi.stubGlobal('AudioContext', FakeCtx)
})
afterEach(() => {
  scopes.splice(0).forEach((s) => s.stop())
  const b = setup()
  b.muted.value = false
  b.volume.value = 1
  scopes.splice(0).forEach((s) => s.stop())
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('useBeep', () => {
  it('plays the presets with the right tones and timing', () => {
    const { play, isSupported } = setup()
    expect(isSupported).toBe(true)
    expect(play('ok')).toBe(true)
    expect(played.map((p) => p.frequency)).toEqual([1320])
    expect(played[0].start).toBe(10)
    expect(played[0].stop).toBeCloseTo(10.09)
    played = []
    play('ng')
    expect(played.map((p) => p.frequency)).toEqual([220, 220])
    expect(played[1].start).toBeCloseTo(10.22)
    played = []
    play('done')
    expect(played.map((p) => p.frequency)).toEqual(BEEP_PRESETS.done.map((t) => t.frequency))
  })

  it('plays custom tones and tones down square waves', () => {
    const { play } = setup()
    play([
      { frequency: 500, duration: 50, type: 'square' },
      { frequency: 600, duration: 50, delay: 100, gain: 0.5 },
    ])
    expect(played.map((p) => [p.frequency, p.type])).toEqual([
      [500, 'square'],
      [600, 'sine'],
    ])
    expect(played[0].peak).toBeCloseTo(0.075)
    expect(played[1].peak).toBeCloseTo(0.075)
    expect(play([])).toBe(false)
  })

  it('shares one AudioContext and closes it when the last user goes away', () => {
    const a = setup()
    const b = setup()
    a.play('ok')
    b.play('ok')
    expect(instances).toHaveLength(1)
    scopes[0].stop()
    expect(instances[0].closed).toBe(false)
    scopes[1].stop()
    expect(instances[0].closed).toBe(true)
  })

  it('global mute and volume apply to every caller and are persisted', async () => {
    const a = setup()
    const b = setup({ volume: 0.5 })
    expect(a.toggleMute()).toBe(true)
    expect(b.muted.value).toBe(true)
    expect(b.play('ok')).toBe(false)
    expect(played).toEqual([])
    a.muted.value = false
    a.volume.value = 0.4
    b.play('ok')
    expect(played[0].peak).toBeCloseTo(0.15 * 0.4 * 0.5)
    await nextTick()
    expect(JSON.parse(localStorage.getItem(BEEP_STORAGE_KEY)!)).toEqual({ muted: false, volume: 0.4 })
  })

  it('local muted silences only that caller', () => {
    const quiet = setup({ muted: true })
    const loud = setup()
    expect(quiet.play('ok')).toBe(false)
    expect(loud.play('ok')).toBe(true)
    expect(played).toHaveLength(1)
  })

  it('skips sounds before any user activation instead of queueing them', async () => {
    initialState = 'suspended'
    Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: false }, configurable: true })
    try {
      const b = setup()
      expect(b.play('ok')).toBe(false)
      expect(played).toEqual([])
      expect(b.unlocked.value).toBe(false)
      // 第一次按鍵自動解鎖
      window.dispatchEvent(new KeyboardEvent('keydown'))
      await Promise.resolve()
      await Promise.resolve()
      expect(b.unlocked.value).toBe(true)
      expect(b.play('ok')).toBe(true)
    } finally {
      delete (navigator as { userActivation?: unknown }).userActivation
    }
  })

  it('is a no-op without Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined)
    const b = setup()
    expect(b.isSupported).toBe(false)
    expect(b.play('ok')).toBe(false)
  })
})

describe('ChptSoundToggle', () => {
  it('toggles the global mute, previews when unmuting and adjusts volume', async () => {
    const other = setup()
    const w = mount(ChptSoundToggle, { props: { showVolume: true } })
    const btn = w.get('[data-sound-button]')
    expect(btn.attributes('aria-label')).toBe('提示音')
    expect(btn.attributes('aria-pressed')).toBe('true')
    await btn.trigger('click')
    expect(other.muted.value).toBe(true)
    expect(btn.attributes('aria-pressed')).toBe('false')
    expect(btn.attributes('title')).toBe('提示音：靜音')
    expect(w.get('[data-sound-volume]').attributes('disabled')).toBeDefined()
    expect(w.emitted('change')).toEqual([[true]])
    await btn.trigger('click')
    await Promise.resolve()
    expect(played.map((p) => p.frequency)).toEqual([1320])
    const range = w.get('[data-sound-volume]')
    await range.setValue('30')
    expect(other.volume.value).toBeCloseTo(0.3)
    expect(range.attributes('aria-valuetext')).toBe('30%')
    w.unmount()
  })

  it('is hidden without Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined)
    const w = mount(ChptSoundToggle)
    expect(w.find('[data-sound-toggle]').exists()).toBe(false)
    w.unmount()
  })
})
