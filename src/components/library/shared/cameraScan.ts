/**
 * 相機用的工具（ChptCameraScanner、ChptPhotoCapture）：能不能用相機、錯誤分類、重複掃描過濾
 *
 * 讀條碼的部分在 codeDetector.ts：那一份需要 jsqr，分開放，只拍照的專案不必安裝
 */

/** 相機開不起來的原因 */
export type CameraErrorKind = 'denied' | 'notFound' | 'inUse' | 'insecure' | 'unsupported' | 'unknown'

/** 這個環境能不能用相機（有 getUserMedia，而且是安全的來源：HTTPS 或 localhost） */
export function cameraAvailability(): 'ok' | 'insecure' | 'unsupported' {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'unsupported'
  if (window.isSecureContext === false) return 'insecure'
  return typeof navigator.mediaDevices?.getUserMedia === 'function' ? 'ok' : 'unsupported'
}

/** getUserMedia 丟出來的錯誤 → 給使用者看的原因 */
export function classifyCameraError(error: unknown): CameraErrorKind {
  const name = (error as { name?: string } | null)?.name ?? ''
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'denied'
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'notFound'
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'inUse'
    case 'TypeError':
      return 'unsupported'
    default:
      return 'unknown'
  }
}

/**
 * 重複掃描過濾：鏡頭對著同一個碼時每一格都會讀到，同一個內容在 windowMs 內只算一次。
 * 回傳的函式：這次的內容要不要算（true = 新的）。
 */
export function createDeduper(windowMs: number, now: () => number = Date.now): (text: string) => boolean {
  const seen = new Map<string, number>()
  return (text) => {
    const t = now()
    for (const [k, at] of seen) if (t - at > windowMs) seen.delete(k)
    const last = seen.get(text)
    seen.set(text, t)
    return last === undefined || t - last > windowMs
  }
}

/** 掃到時的提示音（短促的嗶一聲）；不支援 Web Audio 時什麼都不做 */
export function beep(): void {
  try {
    const Ctx = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.value = 1800
    gain.gain.value = 0.08
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.08)
    osc.onended = () => void ctx.close()
  } catch {
    /* 沒有聲音不影響掃碼 */
  }
}
