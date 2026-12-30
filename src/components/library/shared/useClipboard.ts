import { getCurrentScope, onScopeDispose, ref, shallowRef, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { toTSV } from '../excel/clipboard'
import { overlayHost } from './overlayTarget'

/**
 * useClipboard / copyToClipboard / readClipboard — 剪貼簿
 *
 * ChptCopyButton、ChptLogViewer、ChptJsonViewer 原本各寫一份 `navigator.clipboard.writeText`，
 * 只有 CopyButton 有退路。這裡統一：
 *
 * - 先用 Clipboard API；不能用（非 https、舊瀏覽器、權限被擋）時退回 `execCommand('copy')`，兩者都失敗才算失敗
 * - 傳二維陣列時寫成 TSV（`\t` 分欄、`\r\n` 分列，含換行 / tab 的格子加引號）：貼到 Excel / 試算表剛好一格一格
 * - `html`：同時放一份 HTML（貼到 Word / Outlook 保留表格），純文字的地方仍然拿到 text
 * - `copied` / `failed` 在 `resetAfter` 毫秒後自動變回 false（按鈕的勾勾）；元件卸載時清掉計時器
 * - `read()`：讀剪貼簿文字（瀏覽器會問權限；不支援或被拒回傳 null）
 */

/** 文字，或一列一列的表格資料（寫成 TSV） */
export type ClipboardContent = string | readonly (readonly (string | number | boolean | null | undefined)[])[]

export interface CopyToClipboardOptions {
  /** 同時寫入的 HTML（例如表格的 `<table>`）；瀏覽器不支援多種格式時只寫文字 */
  html?: string
}

/** 表格資料 → TSV；文字原樣 */
export function clipboardText(content: ClipboardContent): string {
  if (typeof content === 'string') return content
  return toTSV(content.map((row) => row.map((v) => (v === null || v === undefined ? '' : typeof v === 'boolean' ? String(v) : v))))
}

const hasDocument = (): boolean => typeof document !== 'undefined'
const clipboardApi = (): Clipboard | undefined => (typeof navigator !== 'undefined' ? navigator.clipboard : undefined)

/** 這個環境能不能複製（Clipboard API 或 execCommand 其中之一） */
export function isClipboardSupported(): boolean {
  return Boolean(clipboardApi()?.writeText) || (hasDocument() && typeof document.execCommand === 'function')
}

/** 能不能讀剪貼簿（只有 Clipboard API 可以；使用時瀏覽器仍可能要求權限） */
export function isClipboardReadSupported(): boolean {
  return Boolean(clipboardApi()?.readText)
}

/** 舊方法：選取隱藏的 textarea 再 execCommand('copy')；完成後焦點回到原本的元素 */
function legacyCopy(text: string, html?: string): boolean {
  if (!hasDocument() || typeof document.execCommand !== 'function') return false
  const ta = document.createElement('textarea')
  // 焦點只是借一下：離開時會收掉東西的元件（ChptExcelEditor）看到這個記號就當作沒離開
  ta.dataset.borrow = ''
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.setAttribute('aria-hidden', 'true')
  ta.style.position = 'fixed'
  ta.style.top = '0'
  ta.style.opacity = '0'
  const active = document.activeElement as HTMLElement | null
  // 要放 HTML 時，在 copy 事件裡自己寫入兩種格式
  const onCopy = (e: ClipboardEvent): void => {
    if (!e.clipboardData) return
    e.clipboardData.setData('text/plain', text)
    if (html) e.clipboardData.setData('text/html', html)
    e.preventDefault()
  }
  ;(overlayHost() ?? document.body).appendChild(ta)
  ta.focus({ preventScroll: true })
  ta.select()
  document.addEventListener('copy', onCopy, true)
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.removeEventListener('copy', onCopy, true)
  // 🔧 不捲頁面：原本的元素被捲到外面時，複製完畫面會跳回去
  active?.focus?.({ preventScroll: true })
  ta.remove()
  return ok
}

/**
 * 複製到剪貼簿；失敗時丟出錯誤（Clipboard API 的錯誤，或 execCommand 失敗）。
 * 不想處理例外時用 useClipboard().copy，回傳 true / false。
 */
export async function copyToClipboard(content: ClipboardContent, options: CopyToClipboardOptions = {}): Promise<void> {
  const text = clipboardText(content)
  const api = clipboardApi()
  try {
    if (options.html && api?.write && typeof ClipboardItem !== 'undefined') {
      await api.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([options.html], { type: 'text/html' }),
        }),
      ])
      return
    }
    if (!api?.writeText) throw new Error('Clipboard API is not available')
    await api.writeText(text)
  } catch (error) {
    // 被權限擋下、或根本沒有 Clipboard API：再試一次舊方法
    if (legacyCopy(text, options.html)) return
    throw error
  }
}

/** 讀剪貼簿文字；不支援或被拒時丟出錯誤 */
export async function readClipboard(): Promise<string> {
  const api = clipboardApi()
  if (!api?.readText) throw new Error('Clipboard read is not available')
  return api.readText()
}

export interface UseClipboardOptions {
  /** copied / failed 維持多久（ms）；0 = 不自動重設。預設 2000 */
  resetAfter?: MaybeRefOrGetter<number>
}

export interface UseClipboardReturn {
  /** 建立時檢查：這個環境能不能複製 */
  isSupported: boolean
  /** 建立時檢查：能不能讀剪貼簿 */
  canRead: boolean
  /** 剛複製成功（resetAfter 後變回 false） */
  copied: Readonly<Ref<boolean>>
  /** 剛複製失敗（resetAfter 後變回 false） */
  failed: Readonly<Ref<boolean>>
  /** 最近一次的錯誤（複製或讀取）；成功時清成 null */
  error: Readonly<Ref<unknown>>
  /** 最近一次複製成功的文字 */
  text: Readonly<Ref<string>>
  /** 複製；成功回傳 true */
  copy: (content: ClipboardContent, options?: CopyToClipboardOptions) => Promise<boolean>
  /** 讀剪貼簿文字；不支援或被拒回傳 null（原因在 error） */
  read: () => Promise<string | null>
  /** 立刻把 copied / failed 變回 false */
  reset: () => void
}

export function useClipboard(options: UseClipboardOptions = {}): UseClipboardReturn {
  const copied = ref(false)
  const failed = ref(false)
  const error = shallowRef<unknown>(null)
  const text = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  /** 連按時只有最後一次的結果算數 */
  let seq = 0

  function reset(): void {
    clearTimeout(timer)
    timer = undefined
    copied.value = false
    failed.value = false
  }
  if (getCurrentScope()) onScopeDispose(() => clearTimeout(timer))

  async function copy(content: ClipboardContent, copyOptions?: CopyToClipboardOptions): Promise<boolean> {
    const id = ++seq
    reset()
    let ok = true
    try {
      await copyToClipboard(content, copyOptions)
      if (id === seq) {
        error.value = null
        text.value = clipboardText(content)
      }
    } catch (e) {
      ok = false
      if (id === seq) error.value = e
    }
    if (id !== seq) return ok
    copied.value = ok
    failed.value = !ok
    const ms = toValue(options.resetAfter) ?? 2000
    if (ms > 0) timer = setTimeout(reset, ms)
    return ok
  }

  async function read(): Promise<string | null> {
    try {
      const value = await readClipboard()
      error.value = null
      return value
    } catch (e) {
      error.value = e
      return null
    }
  }

  return {
    isSupported: isClipboardSupported(),
    canRead: isClipboardReadSupported(),
    copied,
    failed,
    error,
    text,
    copy,
    read,
    reset,
  }
}
