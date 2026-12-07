import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { pickVoice, useSpeech } from '@/components/library/shared/useSpeech'

/** 假的 speechSynthesis：speak 之後由測試決定何時唸完 */
class FakeUtterance {
  text: string
  lang = ''
  voice: SpeechSynthesisVoice | null = null
  rate = 1
  pitch = 1
  volume = 1
  onend: (() => void) | null = null
  onerror: ((e: { error: string }) => void) | null = null
  constructor(text: string) {
    this.text = text
  }
}
let spoken: FakeUtterance[] = []
let synth: {
  speak: ReturnType<typeof vi.fn>
  cancel: ReturnType<typeof vi.fn>
  pause: ReturnType<typeof vi.fn>
  resume: ReturnType<typeof vi.fn>
  getVoices: () => SpeechSynthesisVoice[]
  addEventListener: ReturnType<typeof vi.fn>
  removeEventListener: ReturnType<typeof vi.fn>
}
const voice = (name: string, lang: string, localService = true) => ({ name, lang, voiceURI: name, localService, default: false }) as SpeechSynthesisVoice
let voiceList: SpeechSynthesisVoice[] = []

/** 讓目前在唸的那句唸完 */
async function finishCurrent(ok = true) {
  const u = spoken[spoken.length - 1]
  if (ok) u.onend?.()
  else u.onerror?.({ error: 'synthesis-failed' })
  await flush()
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
  await nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
  spoken = []
  voiceList = [voice('Mei-Jia', 'zh-TW'), voice('Sin-ji', 'zh-HK'), voice('Samantha', 'en-US')]
  synth = {
    speak: vi.fn((u: FakeUtterance) => spoken.push(u)),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    getVoices: () => voiceList,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  document.documentElement.lang = 'zh-TW'
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.documentElement.lang = ''
})

describe('pickVoice', () => {
  it('名稱優先；再來語言完全相同（本機優先）；zh-TW 找不到時用 zh-HK', () => {
    const list = [voice('Remote TW', 'zh-TW', false), voice('Local TW', 'zh_TW'), voice('HK', 'zh-HK'), voice('CN', 'zh-CN'), voice('US', 'en-US')]
    expect(pickVoice(list, 'zh-TW', 'US')?.name).toBe('US')
    expect(pickVoice(list, 'zh-TW')?.name).toBe('Local TW')
    expect(pickVoice([list[2], list[3]], 'zh-TW')?.name).toBe('HK')
    expect(pickVoice([list[4]], 'en-GB')?.name).toBe('US')
    expect(pickVoice([list[4]], 'ja-JP')).toBeNull()
  })
})

describe('useSpeech', () => {
  it('依序唸佇列，句子之間有間隔；語言與語音自動挑', async () => {
    const scope = effectScope()
    const s = scope.run(() => useSpeech({ rate: 1.2 }))!
    expect(s.isSupported).toBe(true)
    const p1 = s.speak('A 線 3 號站 呼叫品管')
    const p2 = s.speak('B 線 換線完成')
    await flush()
    expect(spoken).toHaveLength(1)
    expect(spoken[0].lang).toBe('zh-TW')
    expect(spoken[0].voice?.name).toBe('Mei-Jia')
    expect(spoken[0].rate).toBe(1.2)
    expect(s.current.value).toBe('A 線 3 號站 呼叫品管')
    expect(s.queue.value).toEqual(['B 線 換線完成'])
    await finishCurrent()
    await expect(p1).resolves.toBe(true)
    // 還在間隔中
    expect(spoken).toHaveLength(1)
    vi.advanceTimersByTime(300)
    await flush()
    expect(spoken).toHaveLength(2)
    await finishCurrent()
    await expect(p2).resolves.toBe(true)
    expect(s.speaking.value).toBe(false)
    scope.stop()
  })

  it('repeat：同一句唸兩次', async () => {
    const scope = effectScope()
    const s = scope.run(() => useSpeech())!
    const p = s.speak('呼叫物料', { repeat: 2 })
    await flush()
    await finishCurrent()
    vi.advanceTimersByTime(300)
    await flush()
    expect(spoken.map((u) => u.text)).toEqual(['呼叫物料', '呼叫物料'])
    await finishCurrent()
    await expect(p).resolves.toBe(true)
    scope.stop()
  })

  it('interrupt：取消目前與排隊中的，立刻唸緊急的', async () => {
    const scope = effectScope()
    const s = scope.run(() => useSpeech())!
    const p1 = s.speak('一般通知')
    const p2 = s.speak('排隊中')
    await flush()
    const p3 = s.speak('火警', { interrupt: true })
    expect(synth.cancel).toHaveBeenCalled()
    await expect(p1).resolves.toBe(false)
    await expect(p2).resolves.toBe(false)
    vi.advanceTimersByTime(300)
    await flush()
    expect(spoken[spoken.length - 1].text).toBe('火警')
    await finishCurrent()
    await expect(p3).resolves.toBe(true)
    scope.stop()
  })

  it('dedupeMs：同一句在佇列中或剛唸過時不再排隊', async () => {
    const scope = effectScope()
    const s = scope.run(() => useSpeech({ dedupeMs: 5000 }))!
    void s.speak('溫度過高')
    await expect(s.speak('溫度過高')).resolves.toBe(false)
    await flush()
    await finishCurrent()
    await expect(s.speak('溫度過高')).resolves.toBe(false)
    vi.advanceTimersByTime(5001)
    void s.speak('溫度過高')
    await flush()
    expect(spoken).toHaveLength(2)
    scope.stop()
  })

  it('muted：不唸；靜音時停掉正在唸的', async () => {
    const muted = ref(false)
    const scope = effectScope()
    const s = scope.run(() => useSpeech({ muted }))!
    const p = s.speak('第一句')
    await flush()
    muted.value = true
    await flush()
    await expect(p).resolves.toBe(false)
    expect(synth.cancel).toHaveBeenCalled()
    await expect(s.speak('第二句')).resolves.toBe(false)
    expect(spoken).toHaveLength(1)
    scope.stop()
  })

  it('失敗時 error 有原因（例如還沒有使用者操作）', async () => {
    const scope = effectScope()
    const s = scope.run(() => useSpeech())!
    const p = s.speak('測試')
    await flush()
    spoken[0].onerror?.({ error: 'not-allowed' })
    await expect(p).resolves.toBe(false)
    expect(s.error.value).toBe('not-allowed')
    scope.stop()
  })

  it('cancel 在句子間隔中也能結束，之後還能再唸', async () => {
    const scope = effectScope()
    const s = scope.run(() => useSpeech())!
    void s.speak('一')
    const p2 = s.speak('二')
    await flush()
    await finishCurrent()
    s.cancel()
    await expect(p2).resolves.toBe(false)
    const p3 = s.speak('三')
    await flush()
    expect(spoken[spoken.length - 1].text).toBe('三')
    await finishCurrent()
    await expect(p3).resolves.toBe(true)
    scope.stop()
  })

  it('不支援時 isSupported 為 false、speak 回傳 false', async () => {
    vi.stubGlobal('speechSynthesis', undefined)
    // @ts-expect-error 模擬沒有 Web Speech API 的瀏覽器
    delete window.speechSynthesis
    const s = useSpeech()
    expect(s.isSupported).toBe(false)
    await expect(s.speak('x')).resolves.toBe(false)
  })
})
