import { afterEach, describe, expect, it, vi } from 'vitest'
import { beep, cameraAvailability, classifyCameraError, createDeduper } from '@/components/library/shared/cameraScan'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('cameraAvailability', () => {
  it('非安全來源、沒有 getUserMedia、可以用', () => {
    vi.stubGlobal('isSecureContext', false)
    expect(cameraAvailability()).toBe('insecure')
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('navigator', { mediaDevices: undefined })
    expect(cameraAvailability()).toBe('unsupported')
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.resolve() } })
    expect(cameraAvailability()).toBe('ok')
  })
})

describe('classifyCameraError', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['PermissionDeniedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'notFound'],
    ['OverconstrainedError', 'notFound'],
    ['NotReadableError', 'inUse'],
    ['AbortError', 'inUse'],
    ['TypeError', 'unsupported'],
    ['Whatever', 'unknown'],
  ])('%s → %s', (name, kind) => {
    expect(classifyCameraError({ name })).toBe(kind)
  })
  it('沒有 name', () => {
    expect(classifyCameraError(null)).toBe('unknown')
  })
})

describe('createDeduper', () => {
  it('同一個內容在時間內只算一次；一直看到就一直不算（離開超過時間才再算）', () => {
    let now = 0
    const isNew = createDeduper(1000, () => now)
    expect(isNew('A')).toBe(true)
    now = 500
    expect(isNew('A')).toBe(false)
    expect(isNew('B')).toBe(true)
    now = 1400 // 距離上次看到 A 900ms：仍算重複
    expect(isNew('A')).toBe(false)
    now = 2500 // 距離上次看到 A 1100ms：算新的
    expect(isNew('A')).toBe(true)
  })
})

describe('beep', () => {
  it('用 Web Audio 嗶一聲；沒有 AudioContext 或丟錯時不丟錯', () => {
    const osc = { type: '', frequency: { value: 0 }, connect: vi.fn(() => ({ connect: vi.fn() })), start: vi.fn(), stop: vi.fn(), onended: null as null | (() => void) }
    const close = vi.fn()
    vi.stubGlobal(
      'AudioContext',
      vi.fn().mockImplementation(() => ({ currentTime: 0, destination: {}, createOscillator: () => osc, createGain: () => ({ gain: { value: 0 }, connect: vi.fn() }), close }))
    )
    beep()
    expect(osc.start).toHaveBeenCalled()
    osc.onended?.()
    expect(close).toHaveBeenCalled()
    vi.stubGlobal('AudioContext', undefined)
    expect(() => beep()).not.toThrow()
    vi.stubGlobal(
      'AudioContext',
      vi.fn().mockImplementation(() => {
        throw new Error('blocked')
      })
    )
    expect(() => beep()).not.toThrow()
  })
})
