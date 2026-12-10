import { getCurrentScope, onScopeDispose, readonly, ref, shallowRef, toValue, type MaybeRefOrGetter, type Ref } from 'vue'

/**
 * useVoiceCommand — 語音指令（Web Speech API 的 SpeechRecognition）
 *
 * 戴手套、手上拿著零件時，用說的操作：「開始」「暫停」「完成十二件」「下一個」。
 * - 每個指令可以有多種說法（phrases）；比對前去掉空白、標點，全形半形一致（NFKC），大小寫不分
 * - 完全相同優先，其次是「以這個說法開頭」，再其次是「句子裡有這個說法」；同等級時較長的說法優先
 * - `args: 'number'` 抓說法後面的數字，中文數字也可以（十二、兩百零五、三點五、一二三）
 * - `continuous`：瀏覽器在安靜一陣子後會自己停，這裡會自動重新開始，直到呼叫 `stop()`
 * - 瀏覽器會給幾個候選結果，第一個對得上指令的就算
 * - `handle(text)`：打字或其他來源也走同一套比對（不支援語音的裝置可以用）
 *
 * Chrome（含 Android）、Edge、Safari 支援；Firefox 不支援。Chrome 會把聲音送到雲端辨識，工廠網路要能連外。
 * 沒有麥克風時用 `createSimulatedSpeechRecognition()` 開發、測試、展示。
 */

export interface VoiceCommand {
  id: string
  /** 各種說法，例如 ['完成', '做好了'] */
  phrases: string[]
  /** 抓說法後面的參數：number 數字（含中文數字）、text 其餘文字 */
  args?: 'number' | 'text'
  /** 顯示用名稱 */
  label?: string
}

export interface VoiceMatch {
  id: string
  command: VoiceCommand
  /** 對上的說法 */
  phrase: string
  /** 辨識出的整句 */
  transcript: string
  /** args 抓到的值 */
  value?: number | string
  /** exact 完全相同、prefix 開頭、contains 句子裡有 */
  kind: 'exact' | 'prefix' | 'contains'
  /** 瀏覽器給的信心值 0–1（打字為 1） */
  confidence: number
}

/** 比對用：NFKC、小寫、去掉空白與標點 */
export function normalizeSpeech(text: string): string {
  return String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    // 12.5 的小數點換成「點」，才不會被當成標點去掉
    .replace(/(\d)\.(?=\d)/g, '$1\u9ede') // i18n-ignore
    .replace(/[\s\p{P}\p{S}]+/gu, '')
}

// 中文數字：零〇一二兩两三四五六七八九；單位：十百千、萬万億亿；小數點：點点；負號：負负
const CN_DIGITS: Record<string, number> = {
  '\u96f6': 0, // i18n-ignore
  '\u3007': 0, // i18n-ignore
  '\u4e00': 1, // i18n-ignore
  '\u4e8c': 2, // i18n-ignore
  '\u5169': 2, // i18n-ignore
  '\u4e24': 2, // i18n-ignore
  '\u4e09': 3, // i18n-ignore
  '\u56db': 4, // i18n-ignore
  '\u4e94': 5, // i18n-ignore
  '\u516d': 6, // i18n-ignore
  '\u4e03': 7, // i18n-ignore
  '\u516b': 8, // i18n-ignore
  '\u4e5d': 9, // i18n-ignore
}
const CN_UNITS: Record<string, number> = { '\u5341': 10, '\u767e': 100, '\u5343': 1000 } // i18n-ignore
const CN_BIG: Record<string, number> = { '\u842c': 1e4, '\u4e07': 1e4, '\u5104': 1e8, '\u4ebf': 1e8 } // i18n-ignore
const POINT = new Set(['\u9ede', '\u70b9', '.']) // i18n-ignore
const NEGATIVE = new Set(['\u8ca0', '\u8d1f', '-']) // i18n-ignore

function digitOf(ch: string): number | undefined {
  if (ch >= '0' && ch <= '9') return ch.charCodeAt(0) - 48
  return CN_DIGITS[ch]
}

function parseInteger(chars: string[]): number {
  const hasUnit = chars.some((c) => CN_UNITS[c] || CN_BIG[c])
  if (!hasUnit) return Number(chars.map((c) => digitOf(c)).join('') || '0')
  let total = 0
  let section = 0
  let num = 0
  let prevDigit = false
  for (const ch of chars) {
    const d = digitOf(ch)
    if (d !== undefined) {
      // 阿拉伯數字可以連續（12萬）；中文數字一個字一個數
      num = prevDigit && ch >= '0' && ch <= '9' ? num * 10 + d : d
      prevDigit = ch >= '0' && ch <= '9'
      continue
    }
    prevDigit = false
    if (CN_UNITS[ch]) {
      section += (num || 1) * CN_UNITS[ch]
      num = 0
    } else if (CN_BIG[ch]) {
      total += (section + num || 1) * CN_BIG[ch]
      section = 0
      num = 0
    }
  }
  return total + section + num
}

/**
 * 從開頭讀一個數字：12、12.5、十二、兩百零五、三點五、一二三（逐字念的編號）、負三。
 * 後面的字（件、個…）忽略；開頭不是數字時回傳 null。
 */
export function parseSpokenNumber(text: string): number | null {
  const chars = [...String(text ?? '').normalize('NFKC').replace(/\s+/g, '')]
  let i = 0
  let sign = 1
  if (NEGATIVE.has(chars[0] ?? '')) {
    sign = -1
    i = 1
  }
  const intPart: string[] = []
  const decPart: string[] = []
  let inDecimal = false
  for (; i < chars.length; i++) {
    const ch = chars[i]
    if (digitOf(ch) !== undefined) (inDecimal ? decPart : intPart).push(ch)
    else if (!inDecimal && (CN_UNITS[ch] || CN_BIG[ch])) intPart.push(ch)
    else if (!inDecimal && POINT.has(ch) && intPart.length && digitOf(chars[i + 1] ?? '') !== undefined) inDecimal = true
    else break
  }
  if (!intPart.length) return null
  const int = parseInteger(intPart)
  const dec = decPart.length ? Number(`0.${decPart.map((c) => digitOf(c)).join('')}`) : 0
  return sign * (int + dec)
}

const RANK = { exact: 3, prefix: 2, contains: 1 } as const

/** 找出最符合的指令；都對不上時 null */
export function matchVoiceCommand(transcript: string, commands: readonly VoiceCommand[], confidence = 1): VoiceMatch | null {
  const t = normalizeSpeech(transcript)
  if (!t) return null
  let best: VoiceMatch | null = null
  let bestScore = -1
  for (const command of commands) {
    for (const phrase of command.phrases) {
      const p = normalizeSpeech(phrase)
      if (!p) continue
      const at = t.indexOf(p)
      if (at < 0) continue
      const kind: VoiceMatch['kind'] = t === p ? 'exact' : at === 0 ? 'prefix' : 'contains'
      let value: number | string | undefined
      if (command.args) {
        const rest = t.slice(at + p.length)
        if (command.args === 'number') {
          const n = parseSpokenNumber(rest)
          if (n === null) continue
          value = n
        } else {
          if (!rest) continue
          value = rest
        }
      }
      const score = RANK[kind] * 1000 + p.length
      if (score > bestScore) {
        bestScore = score
        best = { id: command.id, command, phrase, transcript, kind, confidence, ...(value !== undefined ? { value } : {}) }
      }
    }
  }
  return best
}

// ---- SpeechRecognition 的最小型別 ----
export interface SpeechAlternativeLike {
  transcript: string
  confidence: number
}
export interface SpeechResultLike {
  readonly isFinal: boolean
  readonly length: number
  readonly [index: number]: SpeechAlternativeLike
}
export interface SpeechResultEventLike {
  resultIndex: number
  results: { readonly length: number; readonly [index: number]: SpeechResultLike }
}
export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechResultEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}

/** unsupported 不支援、denied 沒有麥克風權限、no-microphone 找不到麥克風、network 連不到辨識服務、failed 其他 */
export type VoiceErrorKind = 'unsupported' | 'denied' | 'no-microphone' | 'network' | 'failed'

type RecognitionCtor = new () => SpeechRecognitionLike
const nativeCtor = (): RecognitionCtor | undefined => {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

/** 這個瀏覽器能不能語音辨識 */
export function isVoiceSupported(): boolean {
  return Boolean(nativeCtor())
}

export interface UseVoiceCommandOptions {
  commands: MaybeRefOrGetter<readonly VoiceCommand[]>
  /** 辨識語言，預設 zh-TW */
  lang?: MaybeRefOrGetter<string>
  /** 一直聽（安靜後自動重新開始），預設 true；false 時聽到一句就停 */
  continuous?: boolean
  /** 對上指令 */
  onCommand?: (match: VoiceMatch) => void
  /** 聽到但對不上任何指令 */
  onNoMatch?: (transcript: string) => void
  onError?: (kind: VoiceErrorKind, detail: string) => void
  /** 瀏覽器給幾個候選，預設 3 */
  maxAlternatives?: number
  /** 替代 SpeechRecognition（測試、模擬）；getter 每次 start 時重新取得，回傳 undefined 用瀏覽器的 */
  recognition?: SpeechRecognitionLike | (() => SpeechRecognitionLike | undefined)
  /** 自動重新開始前等多久（ms），預設 300 */
  restartDelay?: number
}

export interface UseVoiceCommandReturn {
  isSupported: boolean
  /** 麥克風正在收音 */
  listening: Readonly<Ref<boolean>>
  /** 使用者要聽（stop 之前為 true，包含自動重新開始的空檔） */
  enabled: Readonly<Ref<boolean>>
  /** 最近一句（完整） */
  transcript: Readonly<Ref<string>>
  /** 正在說的（還沒說完） */
  interim: Readonly<Ref<string>>
  /** 最近一次對上的指令 */
  last: Readonly<Ref<VoiceMatch | null>>
  error: Readonly<Ref<VoiceErrorKind | null>>
  start: () => boolean
  stop: () => void
  toggle: () => boolean
  /** 用一段文字跑比對（打字、其他來源）；回傳對上的指令 */
  handle: (text: string, confidence?: number) => VoiceMatch | null
}

const FATAL: Record<string, VoiceErrorKind> = {
  'not-allowed': 'denied',
  'service-not-allowed': 'denied',
  'audio-capture': 'no-microphone',
  network: 'network',
  'language-not-supported': 'unsupported',
}

export function useVoiceCommand(options: UseVoiceCommandOptions): UseVoiceCommandReturn {
  const listening = ref(false)
  const enabled = ref(false)
  const transcript = ref('')
  const interim = ref('')
  const last = shallowRef<VoiceMatch | null>(null)
  const error = ref<VoiceErrorKind | null>(null)
  const continuous = options.continuous ?? true
  const isSupported = Boolean(options.recognition || nativeCtor())

  let rec: SpeechRecognitionLike | null = null
  let restartTimer: ReturnType<typeof setTimeout> | null = null

  const fail = (kind: VoiceErrorKind, detail: string): void => {
    error.value = kind
    options.onError?.(kind, detail)
  }

  function handle(text: string, confidence = 1): VoiceMatch | null {
    const match = matchVoiceCommand(text, toValue(options.commands), confidence)
    transcript.value = text
    if (match) {
      last.value = match
      options.onCommand?.(match)
    } else if (normalizeSpeech(text)) options.onNoMatch?.(text)
    return match
  }

  function onResult(event: SpeechResultEventLike): void {
    let pending = ''
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i]
      if (!result) continue
      if (!result.isFinal) {
        pending += result[0]?.transcript ?? ''
        continue
      }
      const commands = toValue(options.commands)
      let matched = false
      for (let a = 0; a < result.length; a++) {
        const alt = result[a]
        const match = alt && matchVoiceCommand(alt.transcript, commands, alt.confidence)
        if (match) {
          transcript.value = alt.transcript
          last.value = match
          options.onCommand?.(match)
          matched = true
          break
        }
      }
      if (!matched) {
        const text = result[0]?.transcript ?? ''
        transcript.value = text
        if (normalizeSpeech(text)) options.onNoMatch?.(text)
      }
    }
    interim.value = pending
  }

  function onError(event: { error: string }): void {
    // no-speech（沒講話）、aborted（自己停的）不算錯
    if (event.error === 'no-speech' || event.error === 'aborted') return
    const kind = FATAL[event.error]
    if (kind) {
      enabled.value = false
      fail(kind, event.error)
    } else fail('failed', event.error)
  }

  function onEnd(): void {
    listening.value = false
    interim.value = ''
    if (enabled.value && continuous) {
      restartTimer = setTimeout(() => {
        restartTimer = null
        if (enabled.value) begin()
      }, options.restartDelay ?? 300)
    } else enabled.value = false
  }

  function detach(r: SpeechRecognitionLike): void {
    r.onresult = null
    r.onerror = null
    r.onend = null
    r.onstart = null
  }

  function resolve(): SpeechRecognitionLike | null {
    const custom = typeof options.recognition === 'function' ? options.recognition() : options.recognition
    if (custom) {
      if (rec && rec !== custom) detach(rec)
      rec = custom
    } else if (!rec || typeof options.recognition === 'function') {
      if (rec && typeof options.recognition === 'function') detach(rec)
      const Ctor = nativeCtor()
      rec = Ctor ? new Ctor() : null
    }
    if (rec) {
      rec.onresult = onResult
      rec.onerror = onError
      rec.onend = onEnd
      rec.onstart = () => {
        listening.value = true
      }
    }
    return rec
  }

  function begin(): boolean {
    const r = rec
    if (!r) return false
    r.lang = toValue(options.lang) ?? 'zh-TW'
    r.continuous = continuous
    r.interimResults = true
    r.maxAlternatives = options.maxAlternatives ?? 3
    try {
      r.start()
      return true
    } catch (e) {
      // InvalidStateError：已經在聽
      if ((e as { name?: string })?.name === 'InvalidStateError') return true
      enabled.value = false
      fail('failed', String((e as Error)?.message ?? e))
      return false
    }
  }

  function start(): boolean {
    if (enabled.value) return true
    if (!resolve()) {
      fail('unsupported', '')
      return false
    }
    error.value = null
    enabled.value = true
    return begin()
  }

  function stop(): void {
    enabled.value = false
    if (restartTimer) clearTimeout(restartTimer)
    restartTimer = null
    interim.value = ''
    if (rec && listening.value) {
      try {
        rec.stop()
      } catch {
        /* 已經停了 */
      }
    }
  }

  const toggle = (): boolean => {
    if (enabled.value) {
      stop()
      return false
    }
    return start()
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      stop()
      if (rec) {
        try {
          rec.abort()
        } catch {
          /* ignore */
        }
        detach(rec)
      }
      listening.value = false
      rec = null
    })
  }

  return {
    isSupported,
    listening: readonly(listening),
    enabled: readonly(enabled),
    transcript: readonly(transcript),
    interim: readonly(interim),
    last,
    error: readonly(error),
    start,
    stop,
    toggle,
    handle,
  }
}

// ---- 模擬辨識 ----

export interface SimulatedSpeechRecognition extends SpeechRecognitionLike {
  /** 模擬說一句；alternatives 是其他候選（例如同音字） */
  say: (text: string, options?: { alternatives?: string[]; confidence?: number }) => void
  /** 模擬說到一半（還沒說完的字） */
  partial: (text: string) => void
  /** 模擬瀏覽器在安靜後自己停止 */
  silence: () => void
  /** 模擬錯誤（'not-allowed'、'network'、'no-speech'…） */
  error: (code: string) => void
  readonly running: boolean
  /** start() 被呼叫幾次 */
  readonly starts: number
}

/**
 * 沒有麥克風時開發、測試、展示用：
 * const sim = createSimulatedSpeechRecognition()
 * useVoiceCommand({ commands, recognition: sim })
 * sim.say('完成十二件')
 */
export function createSimulatedSpeechRecognition(options: { deny?: boolean } = {}): SimulatedSpeechRecognition {
  let running = false
  let starts = 0
  let results: SpeechResultLike[] = []
  const toResult = (texts: string[], isFinal: boolean, confidence: number): SpeechResultLike =>
    Object.assign(
      texts.map((t, i) => ({ transcript: t, confidence: i === 0 ? confidence : confidence / 2 })),
      { isFinal },
    ) as unknown as SpeechResultLike
  const sim: SimulatedSpeechRecognition = {
    lang: '',
    continuous: false,
    interimResults: false,
    maxAlternatives: 1,
    onresult: null,
    onerror: null,
    onend: null,
    onstart: null,
    start() {
      if (running) throw Object.assign(new Error('already started'), { name: 'InvalidStateError' })
      starts++
      if (options.deny) {
        sim.onerror?.({ error: 'not-allowed' })
        sim.onend?.()
        return
      }
      running = true
      results = []
      sim.onstart?.()
    },
    stop() {
      if (!running) return
      running = false
      sim.onend?.()
    },
    abort() {
      if (!running) return
      running = false
      sim.onerror?.({ error: 'aborted' })
      sim.onend?.()
    },
    say(text, opts = {}) {
      if (!running) return
      const texts = [text, ...(opts.alternatives ?? [])].slice(0, Math.max(1, sim.maxAlternatives))
      const last = results[results.length - 1]
      const index = last && !last.isFinal ? results.length - 1 : results.length
      results[index] = toResult(texts, true, opts.confidence ?? 0.9)
      sim.onresult?.({ resultIndex: index, results })
      if (!sim.continuous) sim.stop()
    },
    partial(text) {
      if (!running) return
      const last = results[results.length - 1]
      const index = last && !last.isFinal ? results.length - 1 : results.length
      results[index] = toResult([text], false, 0.5)
      sim.onresult?.({ resultIndex: index, results })
    },
    silence() {
      sim.stop()
    },
    error(code) {
      if (!running) return
      sim.onerror?.({ error: code })
      if (code !== 'no-speech') {
        running = false
        sim.onend?.()
      }
    },
    get running() {
      return running
    },
    get starts() {
      return starts
    },
  }
  return sim
}
