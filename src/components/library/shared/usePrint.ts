/**
 * usePrint — 只印畫面上的某一塊
 *
 * window.print() 印的是整頁：側欄、頂列、按鈕、Toast 都會一起印出來。
 * usePrint 在列印期間把「目標區塊到 <body> 這條路徑以外的兄弟元素」用 @media print 藏起來，
 * 解開路徑上的捲動 / 固定高度，讓長表格可以完整分頁，印完再全部還原。
 *
 * - 深色模式：列印期間自動切回淺色（瀏覽器預設不印背景，深色會變成白紙淺字）
 * - 紙張：size / orientation / margin 寫進 @page；pageNumbers 在頁尾加「第 n 頁，共 m 頁」
 * - title：列印期間換掉 document.title（存成 PDF 時的預設檔名）
 * - beforePrint：可以先載入資料、展開收合區塊；回傳 false 取消列印
 *
 * 用法：
 * ```ts
 * const report = ref<HTMLElement>()
 * const { print, printing } = usePrint({ size: 'A4', orientation: 'landscape' })
 * print(report, { title: `日報-${date}` })
 * ```
 * 分頁控制用 Tailwind：`break-before-page`、`break-inside-avoid`；只在紙上出現用 `hidden print:block`。
 */
import { computed, getCurrentInstance, nextTick, readonly, ref, toValue, type ComponentPublicInstance, type MaybeRefOrGetter, type Ref } from 'vue'
import { holdLightForPrint } from './useDarkMode'
import { useLocale, zhTW } from './config'

export type PrintTarget = Element | ComponentPublicInstance | string | null | undefined

export interface PrintOptions {
  /** 列印期間的文件標題；也是「另存為 PDF」的預設檔名 */
  title?: string
  /** 紙張大小：'A4'、'A5'、'letter'、'80mm 200mm'（標籤 / 收據）…；不給由使用者在對話框選 */
  size?: string
  /** 方向；不給由使用者在對話框選 */
  orientation?: 'portrait' | 'landscape'
  /** 頁面邊界，CSS 寫法：'12mm'、'10mm 12mm' */
  margin?: string
  /** 頁尾右下角印頁碼（Chrome 131+、Safari 18.2+ 支援；不支援的瀏覽器忽略） */
  pageNumbers?: boolean
  /** 印出背景色（狀態色塊、標籤底色），預設 true */
  printBackground?: boolean
  /** 列印期間切回淺色主題，預設 true */
  lightTheme?: boolean
  /** 列印前呼叫（可以 async）；回傳 false 取消 */
  beforePrint?: () => void | boolean | Promise<void | boolean>
  /** 列印對話框關閉後呼叫（不論列印或取消，瀏覽器分不出來） */
  afterPrint?: () => void
}

export interface UsePrintReturn {
  /** 列印目標區塊；不給 / null 印整頁。回傳 false 代表沒有印（正在列印中、beforePrint 取消、找不到目標） */
  print: (target?: MaybeRefOrGetter<PrintTarget>, options?: PrintOptions) => Promise<boolean>
  /** 列印流程進行中（beforePrint 到對話框關閉） */
  printing: Readonly<Ref<boolean>>
}

const TARGET = 'data-chpt-print-target'
const PATH = 'data-chpt-print-path'
const HIDE = 'data-chpt-print-hide'

const BASE_CSS = `@media print {
  [${HIDE}] { display: none !important; }
  [${PATH}] {
    display: block !important; position: static !important; transform: none !important;
    width: auto !important; max-width: none !important; height: auto !important; min-height: 0 !important; max-height: none !important;
    overflow: visible !important; margin: 0 !important; padding: 0 !important; border: 0 !important;
    box-shadow: none !important; background: none !important;
  }
  [${TARGET}] {
    position: static !important; margin: 0 !important; width: auto !important; max-width: none !important;
    height: auto !important; max-height: none !important; overflow: visible !important; box-shadow: none !important;
  }
}`

/** 把字串包成 CSS 字串（content 屬性用） */
function cssString(text: string): string {
  return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`
}

/** 依語系組出 @page 頁碼的 content：「第 " counter(page) " 頁…」 */
export function pageNumberContent(format: (page: string, total: string) => string): string {
  const P = '\u0001'
  const T = '\u0002'
  const parts: string[] = []
  let buf = ''
  for (const ch of format(P, T)) {
    if (ch === P || ch === T) {
      if (buf) parts.push(cssString(buf))
      parts.push(ch === P ? 'counter(page)' : 'counter(pages)')
      buf = ''
    } else {
      buf += ch
    }
  }
  if (buf) parts.push(cssString(buf))
  return parts.join(' ')
}

/** 依選項產生 @page 規則 */
export function pageCss(options: PrintOptions, pageNumberFormat?: (page: string, total: string) => string, area = false): string {
  const decl: string[] = []
  const size = [options.size, options.orientation].filter(Boolean).join(' ')
  if (size) decl.push(`size: ${size};`)
  if (options.margin) decl.push(`margin: ${options.margin};`)
  if (options.pageNumbers && pageNumberFormat) {
    decl.push(`@bottom-right { content: ${pageNumberContent(pageNumberFormat)}; font-size: 9pt; color: #555; }`)
  }
  const scope = area ? `[${TARGET}], [${TARGET}] *` : 'body, body *'
  const color = options.printBackground === false ? '' : `\n@media print { ${scope} { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`
  return (decl.length ? `@page { ${decl.join(' ')} }` : '') + color
}

function resolveElement(target: PrintTarget): Element | null {
  if (target == null) return null
  if (typeof target === 'string') return document.querySelector(target)
  if (target instanceof Element) return target
  const el = (target as ComponentPublicInstance).$el
  return el instanceof Element ? el : null
}

/** 標記目標、路徑與要藏起來的兄弟元素；回傳還原函式 */
function isolate(target: Element): () => void {
  const marked: [Element, string][] = []
  const mark = (el: Element, attr: string) => {
    if (el.hasAttribute(attr)) return
    el.setAttribute(attr, '')
    marked.push([el, attr])
  }
  mark(target, TARGET)
  /** 路徑上每個父元素 → 要保留的那個子元素 */
  const keep = new Map<Element, Element>()
  let node: Element = target
  while (node.parentElement) {
    const parent: Element = node.parentElement
    keep.set(parent, node)
    for (const sib of Array.from(parent.children)) {
      if (sib !== node) mark(sib, HIDE)
    }
    if (parent !== document.documentElement) mark(parent, PATH)
    node = parent
  }
  // 列印時換成紙張寬度，版面可能依寬度多 render 出元素（手機版頂列、Toast）：之後加進路徑的兄弟也藏起來
  const observer = typeof MutationObserver === 'function'
    ? new MutationObserver((records) => {
      for (const r of records) {
        const kept = keep.get(r.target as Element)
        r.addedNodes.forEach((n) => {
          if (n instanceof Element && n !== kept) mark(n, HIDE)
        })
      }
    })
    : null
  keep.forEach((_, parent) => observer?.observe(parent, { childList: true }))
  return () => {
    observer?.disconnect()
    marked.forEach(([el, attr]) => el.removeAttribute(attr))
  }
}

const nextFrame = () => new Promise<void>((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 16)))

/** 等列印對話框關閉：afterprint；保險起見，對話框關閉後第一次互動也算 */
function waitAfterPrint(start: () => void): Promise<void> {
  return new Promise((resolve) => {
    let done = false
    const events = ['pointerdown', 'keydown', 'focus'] as const
    const finish = () => {
      if (done) return
      done = true
      window.removeEventListener('afterprint', finish)
      events.forEach((e) => window.removeEventListener(e, finish, true))
      resolve()
    }
    window.addEventListener('afterprint', finish)
    start()
    // Chrome / Firefox 的 print() 會擋住直到對話框關閉，afterprint 已經觸發；
    // 不會擋的瀏覽器（部分行動版）就等 afterprint 或下一次互動
    if (!done) setTimeout(() => events.forEach((e) => window.addEventListener(e, finish, true)), 0)
  })
}

export function usePrint(defaults: PrintOptions = {}): UsePrintReturn {
  const printing = ref(false)
  // 在元件 setup 裡呼叫才讀得到 ChptConfigProvider 的語系
  const locale = getCurrentInstance() ? useLocale() : computed(() => zhTW)

  async function print(target?: MaybeRefOrGetter<PrintTarget>, overrides: PrintOptions = {}): Promise<boolean> {
    if (typeof window === 'undefined' || typeof window.print !== 'function' || printing.value) return false
    const opts: PrintOptions = { ...defaults, ...overrides }
    printing.value = true
    const cleanups: (() => void)[] = []
    let started = false
    try {
      if ((await opts.beforePrint?.()) === false) return false
      const raw = toValue(target)
      const el = resolveElement(raw)
      if (raw != null && !el) return false

      if (opts.lightTheme !== false) cleanups.push(holdLightForPrint())

      const style = document.createElement('style')
      style.setAttribute('data-chpt-print', '')
      style.textContent = `${el ? BASE_CSS : ''}\n${pageCss(opts, locale.value.print.pageNumber, !!el)}`
      document.head.appendChild(style)
      cleanups.push(() => style.remove())

      if (el) cleanups.push(isolate(el))

      if (opts.title) {
        const prev = document.title
        document.title = opts.title
        cleanups.push(() => {
          document.title = prev
        })
      }

      // 等主題切換後的圖表重繪（canvas / ECharts 依 isDark 換色）
      await nextTick()
      await nextFrame()
      await nextFrame()

      started = true
      await waitAfterPrint(() => window.print())
      return true
    } finally {
      cleanups.reverse().forEach((fn) => fn())
      printing.value = false
      if (started) opts.afterPrint?.()
    }
  }

  return { print, printing: readonly(printing) }
}

export default usePrint
