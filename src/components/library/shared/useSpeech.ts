import { getCurrentScope, onScopeDispose, ref, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

/**
 * useSpeech — 語音播報（Web Speech API 的 speechSynthesis）
 *
 * 安東呼叫、設備警報、揀料指示：現場的人不一定盯著螢幕，用唸的比較快。
 *
 * - speak(text)：排進佇列，一句唸完才唸下一句；回傳 Promise（唸完 true，被取消或失敗 false）
 * - interrupt：緊急的直接插隊（取消目前與排隊中的）
 * - repeat：同一句唸幾次（呼叫通常唸兩次）；dedupeMs：同一句話短時間內不重複排隊
 * - 依 lang 自動挑語音（zh-TW → zh-HK → zh-*），也可以指定 voice
 * - muted：現場可以一鍵靜音；不支援時 speak 直接回傳 false，不會丟錯
 *
 * ⚠️ Chrome / Safari 要求頁面先有一次使用者操作（點擊、按鍵）才允許發聲，
 *    看板頁面請放一個「啟用語音」按鈕，按下時先唸一句（例如「語音已啟用」）。
 */

export interface SpeakOptions {
  /** 語言（BCP 47），預設 useSpeech 的 lang */
  lang?: string
  /** 語音名稱或 voiceURI；找不到時依 lang 挑 */
  voice?: string
  /** 0.1–10，預設 1 */
  rate?: number
  /** 0–2，預設 1 */
  pitch?: number
  /** 0–1，預設 1 */
  volume?: number
  /** 唸幾次，預設 1 */
  repeat?: number
  /** 取消目前與排隊中的，立刻唸這句 */
  interrupt?: boolean
}

export interface UseSpeechOptions extends Omit<SpeakOptions, 'interrupt' | 'lang' | 'voice' | 'rate' | 'pitch' | 'volume'> {
  /** 預設語言；不給時用 <html lang>，再沒有用瀏覽器語言 */
  lang?: MaybeRefOrGetter<string | undefined>
  voice?: MaybeRefOrGetter<string | undefined>
  rate?: MaybeRefOrGetter<number | undefined>
  pitch?: MaybeRefOrGetter<number | undefined>
  volume?: MaybeRefOrGetter<number | undefined>
  /** 同一句話在這段時間（ms）內已經在佇列或剛唸過時不再排隊，預設 0（不檢查） */
  dedupeMs?: number
  /** 一句話之間的間隔（ms），預設 300 */
  gap?: number
  /** 靜音 */
  muted?: MaybeRefOrGetter<boolean | undefined>
}

export interface UseSpeechReturn {
  isSupported: boolean
  /** 正在唸 */
  speaking: Readonly<Ref<boolean>>
  /** 正在唸的那句 */
  current: Readonly<Ref<string | null>>
  /** 排隊中的句子（不含正在唸的） */
  queue: Readonly<Ref<readonly string[]>>
  /** 可用的語音（瀏覽器非同步載入，一開始可能是空的） */
  voices: Readonly<Ref<readonly SpeechSynthesisVoice[]>>
  /** 最近一次失敗的原因（例如 'not-allowed'：還沒有使用者操作） */
  error: Readonly<Ref<string | null>>
  speak: (text: string, options?: SpeakOptions) => Promise<boolean>
  /** 停止並清空佇列 */
  cancel: () => void
  pause: () => void
  resume: () => void
}

const normalizeLang = (lang: string): string => lang.replace('_', '-').toLowerCase()

/**
 * 挑語音：先找名稱 / voiceURI 符合 preferred 的；再找語言完全相同的（本機語音優先）；
 * 再找同語系（zh-TW 找不到時 zh-HK、zh-CN）。都沒有時 null（交給瀏覽器預設）。
 */
export function pickVoice(
  voices: readonly SpeechSynthesisVoice[],
  lang: string | undefined,
  preferred?: string,
): SpeechSynthesisVoice | null {
  if (preferred) {
    const byName = voices.find((v) => v.name === preferred || v.voiceURI === preferred)
    if (byName) return byName
  }
  if (!lang) return null
  const want = normalizeLang(lang)
  const rank = (v: SpeechSynthesisVoice): number => (v.localService ? 0 : 1)
  const exact = voices.filter((v) => normalizeLang(v.lang) === want).sort((a, b) => rank(a) - rank(b))
  if (exact.length) return exact[0]
  const base = want.split('-')[0]
  // 中文：台灣找不到時先找香港（同為繁體）
  const order = base === 'zh' ? ['zh-tw', 'zh-hk', 'zh-hant', 'zh'] : [base]
  for (const prefix of order) {
    const hit = voices.filter((v) => normalizeLang(v.lang).startsWith(prefix)).sort((a, b) => rank(a) - rank(b))
    if (hit.length) return hit[0]
  }
  return null
}

interface QueueItem {
  text: string
  options: SpeakOptions
  resolve: (ok: boolean) => void
}

export function useSpeech(options: UseSpeechOptions = {}): UseSpeechReturn {
  const synth: SpeechSynthesis | undefined =
    typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
      ? window.speechSynthesis
      : undefined

  const speaking = ref(false)
  const current = ref<string | null>(null)
  const pending = shallowRef<QueueItem[]>([])
  const queue = ref<readonly string[]>([])
  const voices = shallowRef<readonly SpeechSynthesisVoice[]>([])
  const error = ref<string | null>(null)
  /** 最近唸過的句子與時間（dedupe 用） */
  const recent = new Map<string, number>()
  let active: QueueItem | null = null
  /** 目前的 utterance：要留著參考，不然有些瀏覽器會被回收、onend 不會觸發 */
  let utterance: SpeechSynthesisUtterance | null = null
  /** 結束目前這次發聲（有些瀏覽器 cancel() 後不會觸發 onend / onerror） */
  let finishUtterance: ((ok: boolean) => void) | null = null
  let gapTimer: ReturnType<typeof setTimeout> | undefined
  let endGap: (() => void) | null = null
  let running = false
  let disposed = false

  const syncQueue = (): void => {
    queue.value = pending.value.map((q) => q.text)
  }

  function loadVoices(): void {
    if (synth) voices.value = synth.getVoices()
  }
  if (synth) {
    loadVoices()
    synth.addEventListener?.('voiceschanged', loadVoices)
  }

  const defaultLang = (): string | undefined =>
    toValue(options.lang) ||
    (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
    (typeof navigator !== 'undefined' ? navigator.language : undefined)

  /** 唸一次；結束（不論成功）時 resolve */
  function utter(text: string, o: SpeakOptions): Promise<boolean> {
    return new Promise((resolve) => {
      if (!synth) return resolve(false)
      const u = new SpeechSynthesisUtterance(text)
      const lang = o.lang ?? defaultLang()
      if (lang) u.lang = lang
      const voice = pickVoice(voices.value, lang, o.voice ?? toValue(options.voice))
      if (voice) u.voice = voice
      u.rate = o.rate ?? toValue(options.rate) ?? 1
      u.pitch = o.pitch ?? toValue(options.pitch) ?? 1
      u.volume = o.volume ?? toValue(options.volume) ?? 1
      let done = false
      const finish = (ok: boolean): void => {
        if (done) return
        done = true
        if (utterance === u) {
          utterance = null
          finishUtterance = null
        }
        resolve(ok)
      }
      u.onend = () => finish(true)
      u.onerror = (e) => {
        // 被我們自己取消的不算錯誤
        if (e.error !== 'interrupted' && e.error !== 'canceled') error.value = e.error
        finish(false)
      }
      utterance = u
      finishUtterance = finish
      synth.speak(u)
    })
  }

  /** 句子之間的間隔；cancel 時立刻結束 */
  function wait(): Promise<void> {
    return new Promise((r) => {
      endGap = () => {
        clearTimeout(gapTimer)
        endGap = null
        r()
      }
      gapTimer = setTimeout(() => endGap?.(), options.gap ?? 300)
    })
  }

  async function runItem(item: QueueItem): Promise<void> {
    active = item
    speaking.value = true
    current.value = item.text
    const times = Math.max(1, Math.floor(item.options.repeat ?? options.repeat ?? 1))
    let ok = true
    for (let i = 0; i < times && active === item; i++) {
      if (i > 0) await wait()
      if (active !== item) break
      ok = (await utter(item.text, item.options)) && ok
    }
    const finished = active === item
    if (finished) {
      if (ok) error.value = null
      recent.set(item.text, Date.now())
      active = null
      speaking.value = false
      current.value = null
    }
    item.resolve(finished && ok)
  }

  /** 依序唸完佇列；第一句不用等，之後每句之間等 gap */
  async function pump(): Promise<void> {
    if (running) return
    running = true
    let first = true
    while (pending.value.length && !disposed) {
      if (!first) {
        await wait()
        if (disposed || !pending.value.length) break
      }
      first = false
      const [item, ...rest] = pending.value
      pending.value = rest
      syncQueue()
      await runItem(item)
    }
    running = false
  }

  function isDuplicate(text: string): boolean {
    const ms = options.dedupeMs ?? 0
    if (ms <= 0) return false
    if (active?.text === text || pending.value.some((q) => q.text === text)) return true
    const last = recent.get(text)
    return last !== undefined && Date.now() - last < ms
  }

  function cancel(): void {
    const dropped = pending.value
    pending.value = []
    syncQueue()
    for (const q of dropped) q.resolve(false)
    endGap?.()
    const had = active !== null || utterance !== null
    active = null
    speaking.value = false
    current.value = null
    if (synth && had) synth.cancel()
    finishUtterance?.(false)
  }

  function speak(text: string, o: SpeakOptions = {}): Promise<boolean> {
    const t = text.trim()
    if (!synth || !t || disposed || toValue(options.muted)) return Promise.resolve(false)
    if (!o.interrupt && isDuplicate(t)) return Promise.resolve(false)
    if (o.interrupt) cancel()
    return new Promise((resolve) => {
      pending.value = [...pending.value, { text: t, options: o, resolve }]
      syncQueue()
      void pump()
    })
  }

  // 靜音時停掉正在唸的
  watch(
    () => Boolean(toValue(options.muted)),
    (m) => {
      if (m) cancel()
    },
  )

  if (getCurrentScope()) {
    onScopeDispose(() => {
      cancel()
      disposed = true
      synth?.removeEventListener?.('voiceschanged', loadVoices)
    })
  }

  return {
    isSupported: Boolean(synth),
    speaking,
    current,
    queue,
    voices,
    error,
    speak,
    cancel,
    pause: () => synth?.pause(),
    resume: () => synth?.resume(),
  }
}
