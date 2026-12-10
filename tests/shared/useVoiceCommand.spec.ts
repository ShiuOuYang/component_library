import { describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import {
  createSimulatedSpeechRecognition,
  isVoiceSupported,
  matchVoiceCommand,
  normalizeSpeech,
  parseSpokenNumber,
  useVoiceCommand,
  type VoiceCommand,
  type VoiceMatch,
} from '@/components/library/shared/useVoiceCommand'

const commands: VoiceCommand[] = [
  { id: 'start', phrases: ['開始', '開工'] },
  { id: 'pause', phrases: ['暫停'] },
  { id: 'done', phrases: ['完成'], args: 'number' },
  { id: 'next', phrases: ['下一個', 'next'] },
  { id: 'next-lot', phrases: ['下一個批次'] },
  { id: 'note', phrases: ['備註'], args: 'text' },
]

describe('voice command helpers', () => {
  it('normalizes text', () => {
    expect(normalizeSpeech(' Ｎｅｘｔ ！ ')).toBe('next')
    expect(normalizeSpeech('完成 12.5 件。')).toBe('完成12點5件')
    expect(normalizeSpeech('')).toBe('')
  })

  it('parses spoken numbers', () => {
    const cases: Array<[string, number | null]> = [
      ['12', 12],
      ['12.5件', 12.5],
      ['十二', 12],
      ['十', 10],
      ['二十', 20],
      ['兩百零五個', 205],
      ['三點五', 3.5],
      ['一二三', 123],
      ['一萬兩千', 12000],
      ['12萬', 120000],
      ['負三', -3],
      ['３０', 30],
      ['件', null],
      ['', null],
    ]
    for (const [text, expected] of cases) expect(parseSpokenNumber(text), text).toBe(expected)
  })

  it('matches commands by exact, prefix and contains; longer phrase wins', () => {
    expect(matchVoiceCommand('開始', commands)).toMatchObject({ id: 'start', kind: 'exact', phrase: '開始' })
    expect(matchVoiceCommand('好 開工了', commands)).toMatchObject({ id: 'start', kind: 'contains', phrase: '開工' })
    expect(matchVoiceCommand('下一個批次', commands)?.id).toBe('next-lot')
    expect(matchVoiceCommand('下一個', commands)?.id).toBe('next')
    expect(matchVoiceCommand('NEXT please', commands)).toMatchObject({ id: 'next', kind: 'prefix' })
    expect(matchVoiceCommand('今天天氣很好', commands)).toBeNull()
    expect(matchVoiceCommand('', commands)).toBeNull()
  })

  it('extracts arguments and skips commands whose argument is missing', () => {
    expect(matchVoiceCommand('完成十二件', commands)).toMatchObject({ id: 'done', value: 12 })
    expect(matchVoiceCommand('完成 3.5', commands)?.value).toBe(3.5)
    expect(matchVoiceCommand('完成', commands)).toBeNull()
    expect(matchVoiceCommand('備註 刀具磨損', commands)).toMatchObject({ id: 'note', value: '刀具磨損' })
    expect(matchVoiceCommand('備註', commands)).toBeNull()
    expect(matchVoiceCommand('開始', commands, 0.4)?.confidence).toBe(0.4)
  })
})

describe('useVoiceCommand', () => {
  it('reports unsupported without a recognizer', () => {
    const onError = vi.fn()
    const voice = useVoiceCommand({ commands, onError })
    expect(isVoiceSupported()).toBe(false)
    expect(voice.isSupported).toBe(false)
    expect(voice.start()).toBe(false)
    expect(voice.error.value).toBe('unsupported')
    expect(onError).toHaveBeenCalledWith('unsupported', '')
    // 打字照樣可以用
    expect(voice.handle('暫停')?.id).toBe('pause')
    expect(voice.last.value?.id).toBe('pause')
  })

  it('listens, matches commands and alternatives, reports no-match', () => {
    const sim = createSimulatedSpeechRecognition()
    const hits: VoiceMatch[] = []
    const misses: string[] = []
    const voice = useVoiceCommand({ commands, recognition: sim, lang: 'zh-TW', onCommand: (m) => hits.push(m), onNoMatch: (t) => misses.push(t) })
    expect(voice.isSupported).toBe(true)
    expect(voice.start()).toBe(true)
    expect(voice.start()).toBe(true)
    expect(sim.starts).toBe(1)
    expect(sim.lang).toBe('zh-TW')
    expect(sim.continuous).toBe(true)
    expect(sim.interimResults).toBe(true)
    expect(sim.maxAlternatives).toBe(3)
    expect(voice.listening.value).toBe(true)

    sim.partial('完成十')
    expect(voice.interim.value).toBe('完成十')
    sim.say('完成十二件')
    expect(voice.interim.value).toBe('')
    expect(hits[0]).toMatchObject({ id: 'done', value: 12, confidence: 0.9 })
    expect(voice.transcript.value).toBe('完成十二件')

    // 第一個候選對不上，第二個對得上
    sim.say('暫挺', { alternatives: ['暫停'] })
    expect(hits[1]).toMatchObject({ id: 'pause', transcript: '暫停', confidence: 0.45 })

    sim.say('今天天氣很好')
    expect(misses).toEqual(['今天天氣很好'])
    expect(voice.transcript.value).toBe('今天天氣很好')
    expect(hits).toHaveLength(2)
  })

  it('restarts after silence until stopped', () => {
    vi.useFakeTimers()
    try {
      const sim = createSimulatedSpeechRecognition()
      const voice = useVoiceCommand({ commands, recognition: sim })
      voice.start()
      sim.silence()
      expect(voice.listening.value).toBe(false)
      expect(voice.enabled.value).toBe(true)
      vi.advanceTimersByTime(300)
      expect(sim.starts).toBe(2)
      expect(voice.listening.value).toBe(true)

      // no-speech 不算錯
      sim.error('no-speech')
      expect(voice.error.value).toBeNull()

      voice.stop()
      expect(voice.enabled.value).toBe(false)
      expect(voice.listening.value).toBe(false)
      vi.advanceTimersByTime(1000)
      expect(sim.starts).toBe(2)

      // 停止前排好的重啟也會取消
      voice.start()
      sim.silence()
      voice.stop()
      vi.advanceTimersByTime(1000)
      expect(sim.starts).toBe(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('stops after one phrase when continuous is false', () => {
    const sim = createSimulatedSpeechRecognition()
    const onCommand = vi.fn()
    const voice = useVoiceCommand({ commands, recognition: sim, continuous: false, onCommand })
    expect(voice.toggle()).toBe(true)
    sim.say('開始')
    expect(onCommand).toHaveBeenCalledTimes(1)
    expect(voice.enabled.value).toBe(false)
    expect(voice.listening.value).toBe(false)
    expect(voice.toggle()).toBe(true)
    expect(voice.toggle()).toBe(false)
  })

  it('stops on fatal errors', () => {
    const onError = vi.fn()
    const voice = useVoiceCommand({ commands, recognition: createSimulatedSpeechRecognition({ deny: true }), onError })
    voice.start()
    expect(voice.error.value).toBe('denied')
    expect(voice.enabled.value).toBe(false)
    expect(onError).toHaveBeenCalledWith('denied', 'not-allowed')

    vi.useFakeTimers()
    try {
      const sim = createSimulatedSpeechRecognition()
      const v2 = useVoiceCommand({ commands, recognition: sim })
      v2.start()
      sim.error('network')
      expect(v2.error.value).toBe('network')
      vi.advanceTimersByTime(1000)
      expect(sim.starts).toBe(1)
      v2.start()
      expect(v2.error.value).toBeNull()
      sim.error('something-odd')
      expect(v2.error.value).toBe('failed')
      vi.advanceTimersByTime(300)
      expect(sim.starts).toBe(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('uses reactive commands, a recognizer getter and cleans up with the scope', () => {
    const sim = createSimulatedSpeechRecognition()
    const list = ref<VoiceCommand[]>([{ id: 'a', phrases: ['甲'] }])
    const onCommand = vi.fn()
    const scope = effectScope()
    const voice = scope.run(() => useVoiceCommand({ commands: list, recognition: () => sim, onCommand }))!
    voice.start()
    sim.say('乙')
    expect(onCommand).not.toHaveBeenCalled()
    list.value = [...list.value, { id: 'b', phrases: ['乙'] }]
    sim.say('乙')
    expect(onCommand.mock.calls[0][0].id).toBe('b')
    scope.stop()
    expect(sim.running).toBe(false)
    expect(sim.onresult).toBeNull()
  })

  it('uses window.webkitSpeechRecognition when present', () => {
    const sim = createSimulatedSpeechRecognition()
    const Ctor = vi.fn(function () {
      return sim
    })
    ;(window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = Ctor
    try {
      expect(isVoiceSupported()).toBe(true)
      const onCommand = vi.fn()
      const voice = useVoiceCommand({ commands, onCommand })
      expect(voice.isSupported).toBe(true)
      voice.start()
      sim.say('下一個')
      expect(onCommand).toHaveBeenCalledTimes(1)
      voice.stop()
      voice.start()
      expect(Ctor).toHaveBeenCalledTimes(1)
    } finally {
      delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    }
  })
})
