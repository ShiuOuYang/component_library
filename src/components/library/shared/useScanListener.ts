import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { classifyKeystrokes, isCharacterKey, isEditableTarget, ScanBuffer, DEFAULT_SCAN_TIMING } from './scanDetector'

/**
 * useScanListener — 全頁接收掃描槍輸入
 *
 * 掃描槍（鍵盤楔）對電腦來說就是鍵盤。看板、領料站、出貨檢查這類頁面常常沒有輸入框，
 * 或焦點停在別的按鈕上：作業員拿起槍就掃，頁面要收得到。
 *
 * - 焦點不在可輸入的欄位時，把快速連續的按鍵收集起來；按 Enter / Tab 時依按鍵速度判斷是不是掃描槍
 *   （人手打的不會被誤判成掃描，Enter 也照常作用）
 * - 有些掃描槍設定成不送 Enter：給 endTimeout，最後一個字之後停頓這麼久就結算
 * - prefix / suffix：去掉掃描槍設定的前後綴；requirePrefix 時只接受有前綴的（辨識「這是掃描槍」最可靠的方法）
 * - pattern：格式不符的不算（例如只收工單號 /^WO-\d+$/）
 * - 判定為掃描時，結尾的 Enter / Tab 會被攔下（不會送出表單、焦點不會跳走）
 * - 輸入法組字中的按鍵不理會
 *
 * ChptScanInput 的 captureGlobal 也是用這個做的；要「掃描結果顯示在欄位裡、有驗證與歷史紀錄」請用 ChptScanInput。
 */

export interface ScanListenerResult {
  /** 條碼內容（已去掉前後綴） */
  code: string
  /** 原始內容 */
  raw: string
  /** 收到的時間（epoch ms） */
  at: number
}

export interface UseScanListenerOptions {
  /** 收到一筆掃描 */
  onScan: (code: string, result: ScanListenerResult) => void
  /** 是否啟用（預設 true） */
  enabled?: MaybeRefOrGetter<boolean | undefined>
  /** 監聽的對象，預設 document */
  target?: MaybeRefOrGetter<EventTarget | null | undefined>
  /** 平均按鍵間隔不超過幾 ms 才算掃描槍，預設 40 */
  maxInterval?: MaybeRefOrGetter<number | undefined>
  /** 最短長度（含前後綴），預設 3 */
  minLength?: MaybeRefOrGetter<number | undefined>
  /** 結尾鍵，預設 ['Enter', 'Tab'] */
  submitKeys?: MaybeRefOrGetter<readonly string[] | undefined>
  /** 不送結尾鍵的掃描槍：停頓多久（ms）就結算；0 表示只看結尾鍵（預設） */
  endTimeout?: MaybeRefOrGetter<number | undefined>
  prefix?: MaybeRefOrGetter<string | undefined>
  suffix?: MaybeRefOrGetter<string | undefined>
  /** 只接受有 prefix 的掃描 */
  requirePrefix?: MaybeRefOrGetter<boolean | undefined>
  /** 去掉前後綴之後要符合的格式 */
  pattern?: MaybeRefOrGetter<RegExp | undefined>
  /** 焦點在輸入框時也收（只觀察，不攔結尾鍵）；預設 false */
  includeEditable?: MaybeRefOrGetter<boolean | undefined>
  /** 額外排除某些按鍵事件（例如元件自己的輸入框） */
  ignore?: (event: KeyboardEvent) => boolean
}

export interface UseScanListenerReturn {
  /** 最近一筆 */
  last: Readonly<Ref<ScanListenerResult | null>>
  /** 停止監聽（scope 結束時自動呼叫） */
  stop: () => void
}

/** 去掉前後綴並檢查；不符合時回傳 null */
export function normalizeScan(
  raw: string,
  rules: { prefix?: string; suffix?: string; requirePrefix?: boolean; pattern?: RegExp } = {},
): string | null {
  let code = raw
  if (rules.prefix) {
    if (code.startsWith(rules.prefix)) code = code.slice(rules.prefix.length)
    else if (rules.requirePrefix) return null
  }
  if (rules.suffix && code.endsWith(rules.suffix)) code = code.slice(0, -rules.suffix.length)
  if (!code) return null
  if (rules.pattern) {
    rules.pattern.lastIndex = 0
    if (!rules.pattern.test(code)) return null
  }
  return code
}

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now())

/** 正在監聽的 */
const listening = new Set<object>()
/** 有人在等掃描嗎：這時候焦點不能停在輸入框裡，不然掃描會打進去 */
export const isListeningForScans = (): boolean => listening.size > 0

export function useScanListener(options: UseScanListenerOptions): UseScanListenerReturn {
  const last = shallowRef<ScanListenerResult | null>(null)
  const buffer = new ScanBuffer(500)
  let idleTimer: ReturnType<typeof setTimeout> | undefined

  const enabled = (): boolean => toValue(options.enabled) ?? true
  const submitKeys = (): readonly string[] => toValue(options.submitKeys) ?? ['Enter', 'Tab']
  const maxInterval = (): number => toValue(options.maxInterval) ?? DEFAULT_SCAN_TIMING.maxInterval
  const minLength = (): number => toValue(options.minLength) ?? DEFAULT_SCAN_TIMING.minLength

  /** 緩衝區是掃描槍輸入時送出；回傳是否送出 */
  function settle(): boolean {
    clearTimeout(idleTimer)
    idleTimer = undefined
    const raw = buffer.value
    const times = buffer.timestamps
    buffer.clear()
    if (!raw || raw.length < minLength()) return false
    if (classifyKeystrokes(times, { maxInterval: maxInterval(), minLength: minLength() }) !== 'scanner') return false
    const code = normalizeScan(raw, {
      prefix: toValue(options.prefix),
      suffix: toValue(options.suffix),
      requirePrefix: toValue(options.requirePrefix),
      pattern: toValue(options.pattern),
    })
    if (code === null) return false
    const result: ScanListenerResult = { code, raw, at: Date.now() }
    last.value = result
    options.onScan(code, result)
    return true
  }

  function onKeydown(event: Event): void {
    const e = event as KeyboardEvent
    if (!enabled() || e.isComposing) return
    if (options.ignore?.(e)) return
    const editable = isEditableTarget(e.target)
    if (editable && !toValue(options.includeEditable)) return
    if (submitKeys().includes(e.key)) {
      if (settle() && !editable) {
        // 掃描槍的 Enter / Tab：不要送出表單、不要移動焦點
        e.preventDefault()
        e.stopPropagation()
      }
      return
    }
    if (!isCharacterKey(e)) return
    buffer.push(e.key, now())
    const wait = toValue(options.endTimeout) ?? 0
    if (wait > 0) {
      clearTimeout(idleTimer)
      idleTimer = setTimeout(settle, wait)
    }
  }

  let current: EventTarget | null = null
  function bind(target: EventTarget | null): void {
    current?.removeEventListener('keydown', onKeydown, true)
    current = target
    current?.addEventListener('keydown', onKeydown, true)
    if (current) listening.add(buffer)
    else listening.delete(buffer)
  }

  let stopWatch: (() => void) | null = null
  if (typeof document !== 'undefined') {
    stopWatch = watch(
      () => (enabled() ? (toValue(options.target) ?? document) : null),
      (target) => {
        buffer.clear()
        clearTimeout(idleTimer)
        bind(target)
      },
      { immediate: true },
    )
  }

  function stop(): void {
    stopWatch?.()
    stopWatch = null
    clearTimeout(idleTimer)
    bind(null)
  }
  if (getCurrentScope()) onScopeDispose(stop)

  return { last, stop }
}
