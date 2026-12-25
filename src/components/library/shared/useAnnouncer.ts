/**
 * useAnnouncer / announce — 讓螢幕閱讀器念出一段訊息
 *
 * 畫面上的變化，看得到的人一眼就知道，用螢幕閱讀器的人卻聽不到：
 * 「已加入 3 筆」「篩選後剩 12 筆」「儲存失敗」「已切換到第 2 頁」。
 * 這裡提供全域共用的報讀區（live region），任何地方呼叫 announce() 就會念出來，
 * 不用每個元件自己放一個隱藏的 aria-live 區塊。
 *
 * - polite（預設）：等目前念的告一段落再念；assertive：立刻打斷，只用在錯誤、警報
 * - 同一段文字連續報讀也會再念一次（先清空再寫入）
 * - 很短時間內的多次呼叫合併成一次報讀，不會互相蓋掉
 * - 念完一段時間後清空，不會被瀏覽模式讀到舊訊息
 * - 有開啟的對話框（aria-modal）時，報讀區暫時移進對話框裡 —— 部分螢幕閱讀器會忽略對話框外面的內容；
 *   有元素全螢幕時移進那個元素，外面的都念不到
 * - 沒有 document（SSR）時什麼都不做
 *
 * ```ts
 * const { announce } = useAnnouncer()
 * announce(`已加入 ${n} 筆工單`)
 * announce('儲存失敗：網路中斷', { politeness: 'assertive' })
 * ```
 */

import { overlayHost } from './overlayTarget'

export type AnnouncePoliteness = 'polite' | 'assertive'

export interface AnnounceOptions {
  /** 預設 polite；assertive 會打斷目前的報讀，只用在錯誤、警報 */
  politeness?: AnnouncePoliteness
  /** 念完多久後清空（毫秒），預設 7000；0 = 不清空 */
  clearAfter?: number
}

export interface UseAnnouncerReturn {
  announce: (message: string, options?: AnnounceOptions) => void
  /** 立刻清空報讀區（例如離開頁面時） */
  clear: () => void
}

/** 寫入前的等待：讓報讀區先清空、也讓同一瞬間的多次呼叫合併 */
const SETTLE = 100
const ATTR = 'data-chpt-announcer'

interface Region {
  el: HTMLElement
  pending: string[]
  timer: ReturnType<typeof setTimeout> | null
  clearTimer: ReturnType<typeof setTimeout> | null
}
const regions: Partial<Record<AnnouncePoliteness, Region>> = {}

function hiddenStyle(el: HTMLElement): void {
  // 和 Tailwind 的 sr-only 相同，但寫在行內：不依賴使用端有沒有產生 sr-only
  Object.assign(el.style, {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: '0',
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    border: '0',
  })
}

function region(politeness: AnnouncePoliteness): Region {
  const existing = regions[politeness]
  if (existing && existing.el.isConnected) return existing
  // 被移出文件（例如整個 body 被換掉）：舊的計時器作廢，重新建立
  if (existing) {
    if (existing.timer !== null) clearTimeout(existing.timer)
    if (existing.clearTimer !== null) clearTimeout(existing.clearTimer)
  }
  const el = document.createElement('div')
  el.setAttribute(ATTR, politeness)
  el.setAttribute('aria-live', politeness)
  el.setAttribute('aria-atomic', 'true')
  // assertive 用 role=alert 讓較舊的螢幕閱讀器也會念；polite 用 role=status
  el.setAttribute('role', politeness === 'assertive' ? 'alert' : 'status')
  hiddenStyle(el)
  document.body.appendChild(el)
  const r: Region = { el, pending: [], timer: null, clearTimer: null }
  regions[politeness] = r
  return r
}

/** 最上層開啟中的 aria-modal 對話框；沒有時是 body（或全螢幕的元素） */
function host(): HTMLElement {
  const layer = overlayHost()
  const modals = (layer?.parentElement ?? document).querySelectorAll<HTMLElement>('[aria-modal="true"]')
  for (let i = modals.length - 1; i >= 0; i--) {
    const m = modals[i]
    if (m.isConnected && !m.closest('[hidden], [inert]')) return m
  }
  return layer ?? document.body
}

export function announce(message: string, options: AnnounceOptions = {}): void {
  if (typeof document === 'undefined') return
  const text = String(message ?? '').trim()
  if (!text) return
  const politeness = options.politeness === 'assertive' ? 'assertive' : 'polite'
  const clearAfter = Math.max(0, options.clearAfter ?? 7000)
  const r = region(politeness)

  // 報讀區放在目前的對話框裡（或 body）
  const parent = host()
  if (r.el.parentElement !== parent) parent.appendChild(r.el)

  r.pending.push(text)
  if (r.timer !== null) return
  if (r.clearTimer !== null) {
    clearTimeout(r.clearTimer)
    r.clearTimer = null
  }
  // 先清空，等一下再寫入：同樣的文字也會被當成新的變化
  r.el.textContent = ''
  r.timer = setTimeout(() => {
    r.timer = null
    r.el.textContent = r.pending.splice(0).join(' ')
    if (clearAfter > 0) {
      r.clearTimer = setTimeout(() => {
        r.clearTimer = null
        r.el.textContent = ''
      }, clearAfter)
    }
  }, SETTLE)
}

export function clearAnnouncements(): void {
  for (const r of Object.values(regions)) {
    if (!r) continue
    if (r.timer !== null) clearTimeout(r.timer)
    if (r.clearTimer !== null) clearTimeout(r.clearTimer)
    r.timer = r.clearTimer = null
    r.pending = []
    r.el.textContent = ''
  }
}

export function useAnnouncer(): UseAnnouncerReturn {
  return { announce, clear: clearAnnouncements }
}
